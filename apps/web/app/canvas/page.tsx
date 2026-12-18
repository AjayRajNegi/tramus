"use client";

import { ReactFlowProvider } from "@xyflow/react";
import { useCanvasUi } from "@/components/canvas/canvas-ui-store";
import { EndpointLibrary } from "@/components/canvas/endpoint-library";
import { FlowCanvas } from "@/components/canvas/flow-canvas";
import { ForkDialog } from "@/components/canvas/fork-dialog";
import {
  ScenarioTree,
  ScenarioTreeHeader,
} from "@/components/canvas/scenario-tree";
import { ShortcutsDialog } from "@/components/canvas/shortcuts-dialog";
import { useNodeActions } from "@/components/canvas/use-node-actions";
import { Skeleton } from "@/components/ui/skeleton";
import { useCanvasGraph } from "@/lib/helper/canvas/use-canvas-graph";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import type { Workspace } from "@/lib/store/w/types";
import { useWorkspaceHydrated } from "@/lib/store/w/use-hydrated";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";

export default function CanvasPage() {
  const hydrated = useWorkspaceHydrated();
  // Typed as always present, but the active id can point at nothing.
  const ws = useWorkspaceStore(selectActiveWorkspace) as Workspace | undefined;

  if (!hydrated || !ws) return <CanvasSkeleton />;

  return (
    <ReactFlowProvider>
      <CanvasView ws={ws} />
    </ReactFlowProvider>
  );
}

function CanvasView({ ws }: { ws: Workspace }) {
  const graph = useCanvasGraph(ws);
  const actions = useNodeActions();
  const forkTarget = useCanvasUi((s) => s.forkTarget);
  const fork = useWorkspaceStore((s) => s.fork);
  const activeScenario = ws.scenarios[ws.activeScenarioId];

  const forkNode = (nodeId: string, name: string): string | null => {
    try {
      fork(ws.id, { nodeId }, name);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Something went wrong.";
    }
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 overflow-hidden">
      <section className="min-w-0 flex-1 p-4">
        <div className="h-full w-full overflow-hidden rounded-xl border border-border bg-background">
          <FlowCanvas actions={actions} graph={graph} ws={ws} />
        </div>
      </section>

      <aside className="flex w-80 shrink-0 flex-col overflow-hidden border-border border-l bg-background">
        <ScenarioTreeHeader ws={ws} />
        <ScenarioTree actions={actions} graph={graph} ws={ws} />
        <EndpointLibrary actions={actions} graph={graph} ws={ws} />
      </aside>

      <ForkDialog
        defaultName={`Fork of ${activeScenario?.name ?? "scenario"}`}
        onClose={() => useCanvasUi.setState({ forkTarget: null })}
        onFork={forkNode}
        target={forkTarget}
      />
      <ShortcutsDialog />
    </div>
  );
}

function CanvasSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading canvas"
      className="flex h-full min-h-0 flex-1 overflow-hidden"
    >
      <section className="min-w-0 flex-1 p-4">
        <Skeleton className="h-full w-full rounded-xl" />
      </section>
      <aside className="flex w-80 shrink-0 flex-col gap-2 border-border border-l p-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-4 h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </aside>
    </div>
  );
}
