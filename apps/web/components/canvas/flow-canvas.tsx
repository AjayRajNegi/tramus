"use client";

import {
  Background,
  type Connection,
  ConnectionMode,
  ControlButton,
  Controls,
  type Edge,
  MiniMap,
  type OnBeforeDelete,
  type OnConnectEnd,
  type OnDelete,
  type OnSelectionChangeFunc,
  Panel,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { Keyboard, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  type ApiNode,
  NODE_HEIGHT,
  NODE_WIDTH,
} from "@/lib/helper/canvas/nodes";
import {
  type CanvasGraph,
  nodeLabel,
} from "@/lib/helper/canvas/use-canvas-graph";
import { getAncestry, getScenarioHistory } from "@/lib/store/w/graph";
import type { Workspace } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { confirmAction } from "@/lib/ui/confirm";
import { nodeTypes } from "./api-node";
import { ENDPOINT_DRAG_TYPE, useCanvasUi } from "./canvas-ui-store";
import { DeleteNodesDialog, type DeleteRequest } from "./delete-nodes-dialog";
import { NodeDetails } from "./node-details";
import type { NodeActions } from "./use-node-actions";

type MenuTarget =
  | { kind: "pane" }
  | { kind: "node"; id: string }
  | { kind: "edge"; edge: Edge };

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function FlowCanvas({
  ws,
  graph,
  actions,
}: {
  ws: Workspace;
  graph: CanvasGraph;
  actions: NodeActions;
}) {
  const rf = useReactFlow<ApiNode, Edge>();
  const { resolvedTheme } = useTheme();
  const wsId = ws.id;
  const scenarioId = ws.activeScenarioId;
  const { readOnly } = graph;

  const removeNodes = useWorkspaceStore((s) => s.removeNodes);
  const detachNodes = useWorkspaceStore((s) => s.detachNodes);
  const setNodePositions = useWorkspaceStore((s) => s.setNodePositions);
  const resetPositions = useWorkspaceStore((s) => s.resetPositions);
  const selectNode = useWorkspaceStore((s) => s.selectNode);
  const selectedNodeId = useWorkspaceStore((s) => s.selectedNodeId);
  const pendingFocusId = useCanvasUi((s) => s.pendingFocusId);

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
  }, [graph.nodes, graph.edges, setNodes, setEdges]);

  // --- Selection: React Flow ⇄ store.selectedNodeId ---------------------
  const nodeCount = nodes.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run when a just-added node appears
  useEffect(() => {
    if (!selectedNodeId) return;
    setNodes((prev) => {
      const target = prev.find((n) => n.id === selectedNodeId);
      if (!target || target.selected) return prev;
      return prev.map((n) => {
        const selected = n.id === selectedNodeId;
        return n.selected === selected ? n : { ...n, selected };
      });
    });
  }, [selectedNodeId, nodeCount, setNodes]);

  const onSelectionChange: OnSelectionChangeFunc<ApiNode, Edge> = useCallback(
    ({ nodes: picked }) => {
      const current = useWorkspaceStore.getState().selectedNodeId;
      if (picked.length === 0) {
        if (current) selectNode(null);
      } else if (!picked.some((n) => n.id === current)) {
        selectNode(picked[0]?.id ?? null);
      }
    },
    [selectNode],
  );
  const selectedCount = nodes.reduce(
    (n, node) => n + (node.selected ? 1 : 0),
    0,
  );

  // Centre on a node that was just added, once it is on the canvas.
  useEffect(() => {
    if (!pendingFocusId) return;
    const node = nodes.find((n) => n.id === pendingFocusId);
    if (!node) return;
    useCanvasUi.setState({ pendingFocusId: null });
    actions.center(node);
  }, [pendingFocusId, nodes, actions]);

  // Re-fit when switching scenario (the first fit comes from `fitView`).
  const seenScenario = useRef(scenarioId);
  useEffect(() => {
    if (seenScenario.current === scenarioId) return;
    seenScenario.current = scenarioId;
    const t = setTimeout(() => void rf.fitView({ duration: 250 }), 50);
    return () => clearTimeout(t);
  }, [scenarioId, rf]);

  // "?" opens the shortcuts list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !isTyping(e.target)) {
        useCanvasUi.setState({ helpOpen: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // --- Connections ------------------------------------------------------
  // Strict mode: a link always runs from a parent's bottom dot (source) to a
  // child's top dot (target), whichever end the drag started from.
  const connectionProblem = useCallback(
    (c: { source: string | null; target: string | null }): string | null => {
      if (readOnly) return "Archived scenarios are read-only.";
      const { source: parentId, target: childId } = c;
      if (!parentId || !childId || parentId === childId) {
        return "A step can't follow itself.";
      }
      if (graph.inheritedIds.has(childId)) {
        const owner = graph.visible[childId]?.scenarioId;
        const name = owner ? ws.scenarios[owner]?.name : undefined;
        return `That step belongs to “${name ?? "another scenario"}”. Fork from it to change what it follows.`;
      }
      const s = useWorkspaceStore.getState();
      const current = s.workspaces[wsId]?.nodes ?? {};
      if (getAncestry(current, parentId).includes(childId)) {
        return "That would make a loop: the step already comes before it.";
      }
      return null;
    },
    [readOnly, graph.inheritedIds, graph.visible, ws.scenarios, wsId],
  );

  const isValidConnection = useCallback(
    (c: Connection | Edge) => connectionProblem(c) === null,
    [connectionProblem],
  );

  const onConnectEnd: OnConnectEnd = useCallback(
    (_event, state) => {
      if (state.isValid !== false || !state.fromNode || !state.toNode) return;
      const fromParent = state.fromHandle?.type === "source";
      const problem = connectionProblem(
        fromParent
          ? { source: state.fromNode.id, target: state.toNode.id }
          : { source: state.toNode.id, target: state.fromNode.id },
      );
      if (problem) toast.error(problem);
    },
    [connectionProblem],
  );

  const onConnect = useCallback(
    async ({ source: parentId, target: childId }: Connection) => {
      const s = useWorkspaceStore.getState();
      const w = s.workspaces[wsId];
      const child = w?.nodes[childId];
      const parent = w?.nodes[parentId];
      if (!w || !child || !parent) return;

      const oldParent = child.parentId ? w.nodes[child.parentId] : undefined;
      if (oldParent && oldParent.id !== parentId) {
        const choice = await confirmAction({
          actions: [{ id: "replace", label: "Change" }],
          description: `“${nodeLabel(w.endpoints, child)}” follows “${nodeLabel(w.endpoints, oldParent)}”. Make it follow “${nodeLabel(w.endpoints, parent)}” instead?`,
          title: "Change what this step follows?",
        });
        if (choice !== "replace") return;
      }
      useWorkspaceStore.getState().setParent(wsId, childId, parentId);
    },
    [wsId],
  );

  const onReconnect = useCallback(
    (oldEdge: Edge, c: Connection) => {
      const s = useWorkspaceStore.getState();
      if (c.target !== oldEdge.target) s.detachNodes(wsId, [oldEdge.target]);
      s.setParent(wsId, c.target, c.source);
    },
    [wsId],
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
      if (doomed.length === 0) return true; // links only: cheap to redraw
      if (pendingDelete.current) return false; // a confirmation is already open

      const ids = new Set(doomed.map((n) => n.id));
      const s = useWorkspaceStore.getState();
      const w = s.workspaces[wsId];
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
    [wsId],
  );

  // One callback with both lists: React Flow removes a node's links before the
  // node itself, and treating those as separate "detach" actions would orphan
  // the children instead of reattaching them to the deleted node's parent.
  const onDelete: OnDelete<ApiNode, Edge> = useCallback(
    ({ nodes: deletedNodes, edges: deletedEdges }) => {
      const ids = new Set(deletedNodes.map((n) => n.id));
      if (ids.size > 0) removeNodes(wsId, [...ids]);

      const detached = deletedEdges
        .filter((e) => !ids.has(e.source) && !ids.has(e.target))
        .map((e) => e.target);
      if (detached.length > 0) detachNodes(wsId, detached);
    },
    [wsId, removeNodes, detachNodes],
  );

  // --- Dragging ---------------------------------------------------------
  const savePositions = useCallback(
    (_: unknown, moved: ApiNode[]) => {
      if (moved.length === 0) return;
      setNodePositions(
        wsId,
        Object.fromEntries(moved.map((n) => [n.id, n.position])),
      );
    },
    [wsId, setNodePositions],
  );

  const resetLayout = () => {
    resetPositions(
      wsId,
      graph.nodes.map((n) => n.id),
    );
    setTimeout(() => void rf.fitView({ duration: 250 }), 50);
  };

  // --- Dropping endpoints from the library -----------------------------
  const onDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes(ENDPOINT_DRAG_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = readOnly ? "none" : "copy";
  };

  const onDrop = (e: React.DragEvent) => {
    const endpointId = e.dataTransfer.getData(ENDPOINT_DRAG_TYPE);
    if (!endpointId) return;
    e.preventDefault();

    // Dropped onto a step: follow it. Otherwise: place it where it was dropped.
    const onto =
      e.target instanceof Element
        ? e.target.closest(".react-flow__node")?.getAttribute("data-id")
        : null;
    if (onto) {
      actions.addEndpoint(endpointId, { parentId: onto });
      return;
    }
    const at = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    actions.addEndpoint(endpointId, {
      position: { x: at.x - NODE_WIDTH / 2, y: at.y - NODE_HEIGHT / 2 },
    });
  };

  // --- Context menu -----------------------------------------------------
  const [menu, setMenu] = useState<MenuTarget>({ kind: "pane" });
  const menuNode =
    menu.kind === "node" ? graph.nodes.find((n) => n.id === menu.id) : null;
  const menuRecord = menuNode ? graph.visible[menuNode.id] : undefined;
  const menuNodeSent =
    menuNode?.data.outcome && menuNode.data.outcome.state !== "planned";
  const canDetach =
    !readOnly &&
    !!menuNode &&
    !menuNode.data.inherited &&
    !!menuRecord?.parentId &&
    !!graph.visible[menuRecord.parentId];

  const empty = graph.nodes.length === 0;
  const hasEndpoints = Object.values(ws.endpoints).some((e) => !e.unsaved);

  return (
    <ContextMenu>
      <ContextMenuTrigger
        className="relative h-full w-full"
        onDragOver={onDragOver}
        onDrop={onDrop}
      >
        <ReactFlow
          colorMode={
            resolvedTheme === "dark"
              ? "dark"
              : resolvedTheme === "light"
                ? "light"
                : "system"
          }
          connectionMode={ConnectionMode.Strict}
          deleteKeyCode={readOnly ? null : ["Backspace", "Delete"]}
          edges={edges}
          edgesReconnectable={!readOnly}
          fitView
          isValidConnection={isValidConnection}
          nodes={nodes}
          nodesConnectable={!readOnly}
          nodeTypes={nodeTypes}
          onBeforeDelete={onBeforeDelete}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          onDelete={onDelete}
          onEdgeContextMenu={(_, edge) => setMenu({ edge, kind: "edge" })}
          onEdgesChange={onEdgesChange}
          onNodeContextMenu={(_, node) => {
            setMenu({ id: node.id, kind: "node" });
            selectNode(node.id);
          }}
          onNodeDoubleClick={(_, node) => actions.openInEditor(node.id)}
          onNodeDragStop={(e, _node, moved) => savePositions(e, moved)}
          onNodesChange={onNodesChange}
          onPaneContextMenu={() => setMenu({ kind: "pane" })}
          onReconnect={onReconnect}
          onSelectionChange={onSelectionChange}
          onSelectionContextMenu={() => setMenu({ kind: "pane" })}
          onSelectionDragStop={savePositions}
          snapGrid={[10, 10]}
          snapToGrid
        >
          <Background />
          <Controls position="bottom-left" showInteractive={false}>
            <ControlButton
              aria-label="Reset layout"
              onClick={resetLayout}
              title="Reset layout"
            >
              <LayoutGrid />
            </ControlButton>
            <ControlButton
              aria-label="Keyboard shortcuts"
              onClick={() => useCanvasUi.setState({ helpOpen: true })}
              title="Keyboard shortcuts (?)"
            >
              <Keyboard />
            </ControlButton>
          </Controls>
          {!empty && <MiniMap pannable position="bottom-right" zoomable />}

          {readOnly && (
            <Panel position="top-left">
              <span className="rounded-md border bg-background px-2 py-1 text-muted-foreground text-xs">
                Archived scenario · read-only
              </span>
            </Panel>
          )}

          {selectedCount <= 1 && (
            <Panel position="top-right">
              <NodeDetails actions={actions} graph={graph} />
            </Panel>
          )}
        </ReactFlow>

        {empty && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="max-w-sm text-center text-sm">
              <p className="font-medium">This scenario's canvas is empty</p>
              {hasEndpoints ? (
                <p className="mt-1 text-muted-foreground">
                  Drag an endpoint here from the list on the right, press its +,
                  or send a request in the editor.
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  Save a request in the{" "}
                  <Link
                    className="pointer-events-auto underline underline-offset-2"
                    href="/editor"
                  >
                    editor
                  </Link>{" "}
                  first; it will show up in the endpoint list.
                </p>
              )}
            </div>
          </div>
        )}
      </ContextMenuTrigger>

      <ContextMenuContent>
        {menu.kind === "node" && menuNode && (
          <>
            <ContextMenuItem onClick={() => actions.openInEditor(menuNode.id)}>
              Open in editor
            </ContextMenuItem>
            {!readOnly && (
              <ContextMenuItem onClick={() => actions.send(menuNode.id)}>
                {menuNodeSent ? "Replay request" : "Send request"}
              </ContextMenuItem>
            )}
            <ContextMenuItem onClick={() => actions.fork(menuNode.id)}>
              Fork from here…
            </ContextMenuItem>
            {!readOnly && !menuNode.data.isHead && (
              <ContextMenuItem onClick={() => actions.setAsHead(menuNode.id)}>
                Set as latest step
              </ContextMenuItem>
            )}
            {canDetach && (
              <ContextMenuItem onClick={() => actions.detach(menuNode.id)}>
                Detach from previous step
              </ContextMenuItem>
            )}
            {menuNode.deletable && (
              <>
                <ContextMenuSeparator />
                <ContextMenuItem
                  onClick={() => actions.remove(menuNode.id)}
                  variant="destructive"
                >
                  Delete step
                </ContextMenuItem>
              </>
            )}
          </>
        )}
        {menu.kind === "edge" && (
          <ContextMenuItem
            disabled={menu.edge.deletable === false}
            onClick={() =>
              void rf.deleteElements({ edges: [{ id: menu.edge.id }] })
            }
            variant="destructive"
          >
            Remove link
          </ContextMenuItem>
        )}
        {(menu.kind === "pane" || (menu.kind === "node" && !menuNode)) && (
          <>
            <ContextMenuItem onClick={() => void rf.fitView({ duration: 250 })}>
              Fit to screen
            </ContextMenuItem>
            <ContextMenuItem onClick={resetLayout}>
              Reset layout
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() => useCanvasUi.setState({ helpOpen: true })}
            >
              Keyboard shortcuts
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>

      <DeleteNodesDialog onAnswer={answerDelete} request={deleteRequest} />
    </ContextMenu>
  );
}
