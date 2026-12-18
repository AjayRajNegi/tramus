"use client";

import { cn } from "cn";
import {
  ChevronRight,
  FolderOpen,
  GitBranch,
  MoreHorizontal,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  type CanvasGraph,
  nodeLabel,
} from "@/lib/helper/canvas/use-canvas-graph";
import type { Scenario, Workspace } from "@/lib/store/w/types";
import {
  MAIN_SCENARIO_ID,
  MAX_SCENARIOS,
  useWorkspaceStore,
} from "@/lib/store/w/workspace.store";
import { OutcomeIndicator } from "./api-node";
import type { NodeActions } from "./use-node-actions";

const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";

export function ScenarioTreeHeader({ ws }: { ws: Workspace }) {
  const live = Object.values(ws.scenarios).filter((sc) => !sc.archived).length;
  return (
    <div className="gap-1 border-border border-b px-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-sm tracking-tight">Scenarios</h2>
        <span
          className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground text-xs tabular-nums"
          title={`${live} of ${MAX_SCENARIOS} active scenarios`}
        >
          {live} / {MAX_SCENARIOS}
        </span>
      </div>
      <p className="mt-1 text-muted-foreground text-xs">
        Switch scenario, or fork a new one from a step.
      </p>
    </div>
  );
}

export function ScenarioTree({
  ws,
  graph,
  actions,
}: {
  ws: Workspace;
  graph: CanvasGraph;
  actions: NodeActions;
}) {
  const switchScenario = useWorkspaceStore((s) => s.switchScenario);
  const selectedNodeId = useWorkspaceStore((s) => s.selectedNodeId);
  const [showArchived, setShowArchived] = useState(false);

  const scenarioList = Object.values(ws.scenarios).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
  const archivedCount = scenarioList.filter((sc) => sc.archived).length;
  const shown = scenarioList.filter(
    (sc) => !sc.archived || showArchived || sc.id === ws.activeScenarioId,
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-2">
      {/* Level 1: Workspace */}
      <div className="flex h-9 items-center gap-2.5 px-2">
        <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium text-foreground text-sm">
          {ws.name}
        </span>
      </div>

      {/* Level 2: Scenarios */}
      <div className="ml-[15px] space-y-0.5 border-border/60 border-l">
        {shown.map((scenario) => {
          const isActive = scenario.id === ws.activeScenarioId;
          return (
            <div key={scenario.id}>
              <ScenarioRow
                isActive={isActive}
                nodeCount={isActive ? graph.nodes.length : undefined}
                onSelect={() => switchScenario(ws.id, scenario.id)}
                scenario={scenario}
                ws={ws}
              />

              {/* Level 3: Steps on this scenario's canvas */}
              {isActive && (
                <div className="mt-1 mb-1 ml-4 space-y-0.5 border-border/60 border-l">
                  {graph.nodes.map((node) => (
                    <div
                      className={cn(
                        "group flex h-8 items-center gap-1 rounded-md pr-1 transition-colors hover:bg-accent/50",
                        node.id === selectedNodeId && "bg-accent/60",
                      )}
                      key={node.id}
                    >
                      <button
                        className={cn(
                          "flex h-full min-w-0 flex-1 items-center gap-2 rounded-md pl-2 text-left text-muted-foreground text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring group-hover:text-foreground",
                          node.data.inherited && "italic opacity-70",
                        )}
                        onClick={() => actions.focus(node.id)}
                        title={
                          node.data.inherited
                            ? `${node.data.label} (from ${node.data.ownerScenario ?? "parent scenario"})`
                            : node.data.label
                        }
                        type="button"
                      >
                        <OutcomeIndicator
                          className="shrink-0"
                          compact
                          outcome={node.data.outcome}
                        />
                        <span className="truncate">{node.data.label}</span>
                      </button>
                      <Tooltip>
                        <TooltipTrigger
                          delay={0}
                          render={
                            <Button
                              aria-label={`Fork from ${node.data.label}`}
                              className="size-6"
                              onClick={() => actions.fork(node.id)}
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

                  {graph.nodes.length === 0 && (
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
    </div>
  );
}

function ScenarioRow({
  ws,
  scenario,
  isActive,
  nodeCount,
  onSelect,
}: {
  ws: Workspace;
  scenario: Scenario;
  isActive: boolean;
  nodeCount?: number;
  onSelect: () => void;
}) {
  const renameScenario = useWorkspaceStore((s) => s.renameScenario);
  const archiveScenario = useWorkspaceStore((s) => s.archiveScenario);
  const restoreScenario = useWorkspaceStore((s) => s.restoreScenario);
  const [renaming, setRenaming] = useState(false);
  // The menu hands focus back to its button as it closes, which would blur
  // (and so end) the rename input that just opened. Skip that for Rename.
  const keepMenuFocus = useRef(true);

  const forkNode = scenario.forkedFromNodeId
    ? ws.nodes[scenario.forkedFromNodeId]
    : undefined;
  const forkedFrom = forkNode
    ? `from ${nodeLabel(ws.endpoints, forkNode)} in ${
        ws.scenarios[forkNode.scenarioId]?.name ?? "another scenario"
      }`
    : null;

  const restore = () => {
    try {
      restoreScenario(ws.id, scenario.id);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (renaming) {
    const finish = (value: string | null) => {
      if (value !== null) renameScenario(ws.id, scenario.id, value);
      keepMenuFocus.current = true;
      setRenaming(false);
    };
    return (
      <div className="py-0.5 pr-2 pl-6">
        <Input
          aria-label="Scenario name"
          autoFocus
          className="h-7 text-sm"
          defaultValue={scenario.name}
          onBlur={(e) => finish(e.currentTarget.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key === "Enter") finish(e.currentTarget.value);
            if (e.key === "Escape") finish(null);
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative flex min-h-8 items-center rounded-md transition-colors hover:bg-accent/50",
        isActive && "bg-accent/40",
        scenario.archived && "opacity-60",
      )}
    >
      {isActive && (
        <span className="absolute left-0 h-full w-0.5 rounded-full bg-primary" />
      )}
      <button
        aria-current={isActive ? "true" : undefined}
        className="flex min-w-0 flex-1 items-start gap-1 rounded-md py-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
        onClick={onSelect}
        onDoubleClick={() => setRenaming(true)}
        type="button"
      >
        <ChevronRight
          className={cn(
            "mt-0.5 ml-2 size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none",
            isActive && "rotate-90",
          )}
        />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate text-sm",
              isActive
                ? "font-medium text-foreground"
                : "text-muted-foreground group-hover:text-foreground",
            )}
          >
            {scenario.name}
          </span>
          {forkedFrom && (
            <span
              className="block truncate text-[11px] text-muted-foreground"
              title={forkedFrom}
            >
              {forkedFrom}
            </span>
          )}
        </span>
        {scenario.archived && (
          <span className="mt-0.5 shrink-0 text-muted-foreground text-xs">
            Archived
          </span>
        )}
        {nodeCount !== undefined && !scenario.archived && (
          <span className="mt-0.5 shrink-0 text-muted-foreground text-xs tabular-nums">
            {nodeCount}
          </span>
        )}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Actions for ${scenario.name}`}
              className="mr-1 size-6 shrink-0"
              size="icon"
              variant="ghost"
            >
              <MoreHorizontal className="size-3.5" />
            </Button>
          }
        />
        <DropdownMenuContent
          align="end"
          finalFocus={() => keepMenuFocus.current}
        >
          <DropdownMenuItem
            onClick={() => {
              keepMenuFocus.current = false;
              setRenaming(true);
            }}
          >
            Rename
          </DropdownMenuItem>
          {scenario.archived ? (
            <DropdownMenuItem onClick={restore}>Restore</DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              disabled={scenario.id === MAIN_SCENARIO_ID}
              onClick={() => archiveScenario(ws.id, scenario.id)}
            >
              Archive
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
