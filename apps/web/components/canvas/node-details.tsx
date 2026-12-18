"use client";

import { cn } from "cn";
import {
  ExternalLink,
  Flag,
  GitBranch,
  Play,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { methodStyle, withoutMethod } from "@/lib/helper/canvas/nodes";
import type { CanvasGraph } from "@/lib/helper/canvas/use-canvas-graph";
import type { NodeId } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { OutcomeIndicator } from "./api-node";
import type { NodeActions } from "./use-node-actions";

/** Details and actions for the selected step, shown over the canvas. */
export function NodeDetails({
  graph,
  actions,
}: {
  graph: CanvasGraph;
  actions: NodeActions;
}) {
  const selectedId = useWorkspaceStore((s) => s.selectedNodeId);
  const selectNode = useWorkspaceStore((s) => s.selectNode);
  const node = selectedId
    ? graph.nodes.find((n) => n.id === selectedId)
    : undefined;
  const record = selectedId ? graph.visible[selectedId] : undefined;
  if (!node || !record) return null;

  const { data } = node;
  const id: NodeId = node.id;
  const snapshot = record.requestSnapshot;
  const enabledHeaders = snapshot.headers.filter((h) => h.enabled).length;
  const sent = data.outcome && data.outcome.state !== "planned";
  const editable = !graph.readOnly;

  return (
    <div className="w-72 rounded-lg border bg-background/95 p-3 text-xs shadow-md backdrop-blur">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "font-semibold text-[10px]",
                methodStyle(data.method),
              )}
            >
              {data.method}
            </span>
            <span className="truncate font-medium text-sm">
              {withoutMethod(data.label, data.method)}
            </span>
          </div>
          <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
            {data.url}
          </p>
        </div>
        <Button
          aria-label="Close details"
          className="size-6"
          onClick={() => selectNode(null)}
          size="icon"
          variant="ghost"
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">Result</dt>
        <dd className="min-w-0">
          <OutcomeIndicator outcome={data.outcome} />
        </dd>
        <dt className="text-muted-foreground">Request</dt>
        <dd>
          {enabledHeaders} header{enabledHeaders === 1 ? "" : "s"}
          {snapshot.body.type !== "none" && ` · ${snapshot.body.type} body`}
        </dd>
        {data.inherited && (
          <>
            <dt className="text-muted-foreground">From</dt>
            <dd>{data.ownerScenario ?? "parent scenario"} (read-only here)</dd>
          </>
        )}
        {data.isHead && (
          <>
            <dt className="text-muted-foreground">Latest</dt>
            <dd>New requests in this scenario follow this step.</dd>
          </>
        )}
      </dl>

      <div className="mt-3 flex flex-col-reverse gap-1.5">
        <div className="flex justify-between">
          <Button onClick={() => actions.openInEditor(id)} size="sm">
            <ExternalLink />
            Open in editor
          </Button>
          {node.deletable && (
            <Button
              aria-label="Delete step"
              onClick={() => actions.remove(id)}
              size="sm"
              variant="ghost"
            >
              <Trash2 className="text-destructive" />
            </Button>
          )}
        </div>
        <div className="flex justify-between">
          {editable && (
            <Button
              onClick={() => actions.send(id)}
              size="sm"
              variant="outline"
            >
              {sent ? <RotateCcw /> : <Play />}
              {sent ? "Replay" : "Send"}
            </Button>
          )}
          <Button onClick={() => actions.fork(id)} size="sm" variant="outline">
            <GitBranch />
            Fork
          </Button>
          {editable && !data.isHead && (
            <Button
              onClick={() => actions.setAsHead(id)}
              size="sm"
              variant="outline"
            >
              <Flag />
              Set as latest
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
