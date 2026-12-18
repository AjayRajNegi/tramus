"use client";

import {
  Background,
  type Connection,
  ConnectionMode,
  type Edge,
  type OnBeforeDelete,
  type OnDelete,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { ChevronRight, FolderOpen, GitBranch, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nodeTypes } from "@/components/canvas/api-node";
import {
  DeleteNodesDialog,
  type DeleteRequest,
} from "@/components/canvas/delete-nodes-dialog";
import { ForkDialog, type ForkTarget } from "@/components/canvas/fork-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { constructGraph } from "@/lib/helper/canvas/edges";
import type { ApiNode } from "@/lib/helper/canvas/nodes";
import { getAncestry, getScenarioHistory } from "@/lib/store/w/graph";
import { stripFileContents } from "@/lib/store/w/helpers";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import type {
  Endpoint,
  NodeId,
  Point,
  Scenario,
  TimelineNode,
  Workspace,
} from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";

const METHOD_STYLE: Record<string, string> = {
  DELETE: "text-destructive",
  GET: "text-emerald-600 dark:text-emerald-400",
  PATCH: "text-violet-700 dark:text-violet-400",
  POST: "text-amber-700 dark:text-amber-400",
  PUT: "text-sky-700 dark:text-sky-400",
};

const NO_NODES: Record<NodeId, TimelineNode> = {};
const NO_POSITIONS: Record<NodeId, Point> = {};
const NO_SCENARIOS: Record<string, Scenario> = {};
const NO_ENDPOINTS: Record<string, Endpoint> = {};

const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";

export default function Canvas() {
  // The selector is typed as always present, but the active id can point at
  // nothing before the persisted store loads.
  const ws = useWorkspaceStore(selectActiveWorkspace) as Workspace | undefined;
  const addNode = useWorkspaceStore((s) => s.addNode);
  const setParent = useWorkspaceStore((s) => s.setParent);
  const removeNodes = useWorkspaceStore((s) => s.removeNodes);
  const detachNodes = useWorkspaceStore((s) => s.detachNodes);
  const setNodePositions = useWorkspaceStore((s) => s.setNodePositions);
  const fork = useWorkspaceStore((s) => s.fork);
  const switchScenario = useWorkspaceStore((s) => s.switchScenario);

  const workspaceId = ws?.id;
  const storeNodes = ws?.nodes ?? NO_NODES;
  const activeScenarioId = ws?.activeScenarioId;
  const positionOverrides = ws?.positionOverrides ?? NO_POSITIONS;
  const scenarios = ws?.scenarios ?? NO_SCENARIOS;
  const endpoints = ws?.endpoints ?? NO_ENDPOINTS;

  const activeScenario = activeScenarioId
    ? scenarios[activeScenarioId]
    : undefined;
  const readOnly = activeScenario?.archived ?? false;
  const headNodeId = activeScenario?.headNodeId ?? null;

  // The scenario's own nodes plus everything they descend from. A fork owns
  // no nodes at first, so without its lineage the canvas would be empty.
  const { visibleNodes, inheritedIds } = useMemo(() => {
    const visible: Record<NodeId, TimelineNode> = {};
    const inherited = new Set<NodeId>();
    const include = (id: NodeId) => {
      for (const ancestorId of getAncestry(storeNodes, id)) {
        const node = storeNodes[ancestorId];
        if (!node || visible[ancestorId]) continue;
        visible[ancestorId] = node;
        if (node.scenarioId !== activeScenarioId) inherited.add(ancestorId);
      }
    };

    if (headNodeId) include(headNodeId);
    for (const node of Object.values(storeNodes)) {
      if (node.scenarioId === activeScenarioId) include(node.id);
    }
    return { inheritedIds: inherited, visibleNodes: visible };
  }, [storeNodes, activeScenarioId, headNodeId]);

  const graph = useMemo(() => {
    const { nodes, edges } = constructGraph(visibleNodes, positionOverrides);
    return {
      // Inherited steps belong to another scenario's history: show them, but
      // don't let this scenario delete them or change their parent.
      edges: edges.map((e) => ({
        ...e,
        deletable: !readOnly && !inheritedIds.has(e.target),
      })),
      nodes: nodes.map(
        (n): ApiNode => ({
          ...n,
          data: {
            ...n.data,
            inherited: inheritedIds.has(n.id),
            // The endpoint's name; "METHOD url" only if it has been deleted.
            label: nodeLabel(endpoints, visibleNodes[n.id], n.data.label),
          },
          deletable: !readOnly && !inheritedIds.has(n.id),
        }),
      ),
    };
  }, [visibleNodes, positionOverrides, inheritedIds, readOnly, endpoints]);

  const [nodes, setNodes, onNodesChange] = useNodesState<ApiNode>(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(graph.edges);

  // Sync from the store without throwing away React Flow's own state
  // (selection, measured size, a drag in progress).
  useEffect(() => {
    setNodes((prev) => {
      const byId = new Map(prev.map((n) => [n.id, n]));
      return graph.nodes.map((n) => {
        const old = byId.get(n.id);
        if (!old) return n;
        return {
          ...n,
          dragging: old.dragging,
          measured: old.measured,
          position: old.dragging ? old.position : n.position,
          selected: old.selected,
        };
      });
    });
    setEdges((prev) => {
      const selected = new Set(prev.filter((e) => e.selected).map((e) => e.id));
      return graph.edges.map((e) =>
        selected.has(e.id) ? { ...e, selected: true } : e,
      );
    });
  }, [graph, setNodes, setEdges]);

  const isValidConnection = useCallback(
    (c: Connection | Edge) => {
      if (readOnly) return false;
      const link = resolveLink(c);
      if (!link) return false;
      if (inheritedIds.has(link.childId)) return false; // another scenario's history
      const state = useWorkspaceStore.getState();
      const current = state.workspaces[state.activeWorkspaceId]?.nodes ?? {};
      return !getAncestry(current, link.parentId).includes(link.childId); // no cycles
    },
    [readOnly, inheritedIds],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const link = resolveLink(c);
      if (link && workspaceId) {
        setParent(workspaceId, link.childId, link.parentId);
      }
    },
    [workspaceId, setParent],
  );

  // --- Deleting ---------------------------------------------------------
  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(
    null,
  );
  const pendingDelete = useRef<((ok: boolean) => void) | null>(null);

  const answerDelete = useCallback((confirmed: boolean) => {
    pendingDelete.current?.(confirmed);
    pendingDelete.current = null;
    setDeleteRequest(null);
  }, []);

  const onBeforeDelete: OnBeforeDelete<ApiNode, Edge> = useCallback(
    async ({ nodes: doomed }) => {
      if (doomed.length === 0) return true; // edges only: cheap to redraw
      if (pendingDelete.current) return false; // a confirmation is already open

      const ids = new Set(doomed.map((n) => n.id));
      const state = useWorkspaceStore.getState();
      const w = state.workspaces[state.activeWorkspaceId];
      const affectedScenarios = w
        ? Object.values(w.scenarios)
            .filter(
              (sc) =>
                sc.id !== w.activeScenarioId &&
                getScenarioHistory(w, sc.id).some((id) => ids.has(id)),
            )
            .map((sc) => sc.name)
        : [];

      return new Promise<boolean>((resolve) => {
        pendingDelete.current = resolve;
        setDeleteRequest({ affectedScenarios, count: ids.size });
      });
    },
    [],
  );

  // One callback with both lists: React Flow removes a node's edges before the
  // node itself, and treating those as separate "detach" actions would orphan
  // the children instead of reattaching them to the deleted node's parent.
  const onDelete: OnDelete<ApiNode, Edge> = useCallback(
    ({ nodes: deletedNodes, edges: deletedEdges }) => {
      if (!workspaceId) return;
      const ids = new Set(deletedNodes.map((n) => n.id));
      if (ids.size > 0) removeNodes(workspaceId, [...ids]);

      const detached = deletedEdges
        .filter((e) => !ids.has(e.source) && !ids.has(e.target))
        .map((e) => e.target);
      if (detached.length > 0) detachNodes(workspaceId, detached);
    },
    [workspaceId, removeNodes, detachNodes],
  );

  // --- Dragging ---------------------------------------------------------
  const savePositions = useCallback(
    (_: unknown, moved: ApiNode[]) => {
      if (!workspaceId || moved.length === 0) return;
      setNodePositions(
        workspaceId,
        Object.fromEntries(moved.map((n) => [n.id, n.position])),
      );
    },
    [workspaceId, setNodePositions],
  );

  // --- Forking ----------------------------------------------------------
  const [forkTarget, setForkTarget] = useState<ForkTarget | null>(null);

  const forkNode = (nodeId: string, name: string): string | null => {
    if (!workspaceId) return "No workspace is open.";
    try {
      fork(workspaceId, { nodeId }, name);
      return null;
    } catch (e) {
      return errorMessage(e);
    }
  };

  // --- Endpoint library ------------------------------------------------
  const endpointList = useMemo(
    () =>
      Object.values(endpoints)
        .filter((e) => !e.unsaved)
        .sort((a, b) => a.createdAt - b.createdAt),
    [endpoints],
  );

  // Endpoints this scenario already has a node for (one node per endpoint).
  const endpointsOnCanvas = useMemo(
    () =>
      new Set(
        Object.values(visibleNodes)
          .filter((n) => n.scenarioId === activeScenarioId)
          .map((n) => n.endpointId),
      ),
    [visibleNodes, activeScenarioId],
  );

  const addEndpoint = (endpoint: Endpoint) => {
    if (!workspaceId || readOnly || endpointsOnCanvas.has(endpoint.id)) return;
    addNode(workspaceId, {
      endpointId: endpoint.id,
      requestId: crypto.randomUUID(),
      snapshot: stripFileContents(endpoint.definition),
    });
  };

  // --- Scenario list ----------------------------------------------------
  const [showArchived, setShowArchived] = useState(false);
  const scenarioList = Object.values(scenarios).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
  const liveScenarios = scenarioList.filter((sc) => !sc.archived);
  const archivedCount = scenarioList.length - liveScenarios.length;
  const shownScenarios = scenarioList.filter(
    (sc) => !sc.archived || showArchived || sc.id === activeScenarioId,
  );

  if (!ws) return null;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 overflow-hidden">
      {/* Flow canvas */}
      <section className="min-w-0 flex-1 p-4">
        <div className="h-full w-full overflow-hidden rounded-xl border border-border bg-background">
          <ReactFlow
            connectionMode={ConnectionMode.Loose}
            edges={edges}
            fitView
            isValidConnection={isValidConnection}
            key={activeScenarioId}
            nodes={nodes}
            nodesConnectable={!readOnly}
            nodeTypes={nodeTypes}
            onBeforeDelete={onBeforeDelete}
            onConnect={onConnect}
            onDelete={onDelete}
            onEdgesChange={onEdgesChange}
            onNodeDragStop={(e, _node, moved) => savePositions(e, moved)}
            onNodesChange={onNodesChange}
            onSelectionDragStop={savePositions}
          >
            <Background />
            {/* <MiniMap className="bg-background" /> */}
            {/* <Controls className="bg-background text-foreground" /> */}
          </ReactFlow>
        </div>
      </section>

      {/* Scenarios + endpoints sidebar */}
      <aside className="flex w-80 shrink-0 flex-col overflow-hidden border-border border-l bg-background">
        <Card className="flex h-full flex-col gap-0 overflow-hidden rounded-none border-0 bg-transparent py-0 shadow-none">
          <CardHeader className="gap-1 border-border border-b px-4 py-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm tracking-tight">
                Scenarios
              </h2>
              <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground text-xs tabular-nums">
                {liveScenarios.length}
              </span>
            </div>
            <p className="text-muted-foreground text-xs">
              Switch scenario, or fork a new one from a step.
            </p>
          </CardHeader>

          {/* Tree: workspace → scenarios → nodes of the active scenario */}
          <CardContent className="min-h-0 flex-1 overflow-y-auto p-2">
            {/* Level 1: Workspace */}
            <div className="flex h-9 items-center gap-2.5 px-2">
              <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium text-foreground text-sm">
                {ws.name}
              </span>
            </div>

            {/* Level 2: Scenarios */}
            <div className="ml-[15px] space-y-0.5 border-border/60 border-l">
              {shownScenarios.map((scenario) => {
                const isActive = scenario.id === activeScenarioId;

                return (
                  <div key={scenario.id}>
                    <button
                      aria-current={isActive ? "true" : undefined}
                      className={`group relative flex h-8 w-full items-center gap-1 rounded-md pr-2 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                        isActive ? "bg-accent/40" : ""
                      } ${scenario.archived ? "opacity-60" : ""}`}
                      onClick={() => switchScenario(ws.id, scenario.id)}
                      type="button"
                    >
                      {isActive && (
                        <span className="absolute left-0 h-full w-0.5 rounded-full bg-primary" />
                      )}
                      <ChevronRight
                        className={`ml-2 size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none ${
                          isActive ? "rotate-90" : ""
                        }`}
                      />
                      <span
                        className={`min-w-0 flex-1 truncate text-sm ${
                          isActive
                            ? "font-medium text-foreground"
                            : "text-muted-foreground group-hover:text-foreground"
                        }`}
                      >
                        {scenario.name}
                      </span>
                      {scenario.archived && (
                        <span className="text-muted-foreground text-xs">
                          Archived · read-only
                        </span>
                      )}
                      {isActive && !scenario.archived && (
                        <span className="text-muted-foreground text-xs tabular-nums">
                          {nodes.length}
                        </span>
                      )}
                    </button>

                    {/* Level 3: Nodes on this scenario's canvas */}
                    {isActive && (
                      <div className="mt-1 mb-1 ml-4 space-y-0.5 border-border/60 border-l">
                        {nodes.map((node) => (
                          <div
                            className="group flex h-8 items-center gap-1 rounded-md pr-1 pl-2 transition-colors hover:bg-accent/50"
                            key={node.id}
                          >
                            <span
                              className={`min-w-0 flex-1 truncate text-muted-foreground text-xs group-hover:text-foreground ${
                                node.data.inherited ? "italic opacity-70" : ""
                              }`}
                              title={
                                node.data.inherited
                                  ? `${node.data.label} (from parent scenario)`
                                  : node.data.label
                              }
                            >
                              {node.data.label}
                            </span>
                            <Tooltip>
                              <TooltipTrigger
                                delay={0}
                                render={
                                  <Button
                                    aria-label={`Fork from ${node.data.label}`}
                                    onClick={() =>
                                      setForkTarget({
                                        label: node.data.label,
                                        nodeId: node.id,
                                      })
                                    }
                                    size="icon"
                                    variant="ghost"
                                  >
                                    <GitBranch className="size-3.5" />
                                  </Button>
                                }
                              />
                              <TooltipContent side="left">
                                Fork from here
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        ))}

                        {nodes.length === 0 && (
                          <p className="px-2 py-2 text-muted-foreground text-xs">
                            Nothing on the canvas yet. Add an endpoint below.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {archivedCount > 0 && (
              <button
                className="mt-1 ml-[15px] px-2 py-1 text-muted-foreground text-xs hover:text-foreground"
                onClick={() => setShowArchived((v) => !v)}
                type="button"
              >
                {showArchived ? "Hide" : "Show"} archived ({archivedCount})
              </button>
            )}
          </CardContent>

          {/* Endpoint library: pinned, scrolls on its own */}
          <CardFooter className="max-h-[45%] min-h-0 flex-col items-stretch gap-0 border-border border-t p-2">
            <div className="flex h-8 shrink-0 items-center justify-between px-2">
              <span className="font-medium text-foreground text-xs">
                Endpoints
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {endpointList.length}
              </span>
            </div>

            <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
              {endpointList.map((endpoint) => {
                const onCanvas = endpointsOnCanvas.has(endpoint.id);
                return (
                  <div
                    className="group flex h-8 items-center gap-1 rounded-md pr-1 pl-2 transition-colors hover:bg-accent/50"
                    key={endpoint.id}
                  >
                    <span
                      className={`w-11 shrink-0 font-semibold text-[11px] leading-none ${
                        METHOD_STYLE[endpoint.definition.method] ??
                        "text-primary"
                      }`}
                    >
                      {endpoint.definition.method}
                    </span>

                    <span
                      className="min-w-0 flex-1 truncate text-muted-foreground text-xs group-hover:text-foreground"
                      title={endpoint.definition.url}
                    >
                      {endpoint.name}
                    </span>

                    {onCanvas ? (
                      <span className="shrink-0 px-1 text-[11px] text-muted-foreground">
                        On canvas
                      </span>
                    ) : (
                      <Tooltip>
                        <TooltipTrigger
                          delay={0}
                          render={
                            <Button
                              aria-label={`Add ${endpoint.name} to canvas`}
                              className="size-6 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-accent-foreground focus-visible:opacity-100 group-hover:opacity-100"
                              disabled={readOnly}
                              onClick={() => addEndpoint(endpoint)}
                              size="icon"
                              variant="ghost"
                            >
                              <Plus className="size-3.5" />
                            </Button>
                          }
                        />
                        <TooltipContent side="left">
                          <p>
                            {readOnly
                              ? "Archived scenarios are read-only"
                              : "Add to canvas"}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                );
              })}

              {endpointList.length === 0 && (
                <p className="px-2 py-4 text-center text-muted-foreground text-xs">
                  No saved endpoints yet. Save a request in the editor first.
                </p>
              )}
            </div>
          </CardFooter>
        </Card>
      </aside>

      <ForkDialog
        defaultName={`Fork of ${activeScenario?.name ?? "scenario"}`}
        onClose={() => setForkTarget(null)}
        onFork={forkNode}
        target={forkTarget}
      />
      <DeleteNodesDialog onAnswer={answerDelete} request={deleteRequest} />
    </div>
  );
}

function nodeLabel(
  endpoints: Record<string, Endpoint>,
  node: TimelineNode | undefined,
  fallback: string,
): string {
  const name = node ? endpoints[node.endpointId]?.name.trim() : "";
  return name || fallback;
}

function resolveLink(c: Connection | Edge) {
  const { source, target, sourceHandle, targetHandle } = c;
  if (source === target) return null;
  if (sourceHandle === "bottom" && targetHandle === "top")
    return { childId: target, parentId: source };
  if (sourceHandle === "top" && targetHandle === "bottom")
    return { childId: source, parentId: target };
  return null;
}
