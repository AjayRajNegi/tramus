"use client";

import { cn } from "cn";
import { Crosshair, Folder, GripVertical, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { methodStyle, withoutMethod } from "@/lib/helper/canvas/nodes";
import type { CanvasGraph } from "@/lib/helper/canvas/use-canvas-graph";
import type { Endpoint, Workspace } from "@/lib/store/w/types";
import { ENDPOINT_DRAG_TYPE } from "./canvas-ui-store";
import type { NodeActions } from "./use-node-actions";

const NO_FOLDER = "";

export function EndpointLibrary({
  ws,
  graph,
  actions,
}: {
  ws: Workspace;
  graph: CanvasGraph;
  actions: NodeActions;
}) {
  const [query, setQuery] = useState("");

  const saved = useMemo(
    () =>
      Object.values(ws.endpoints)
        .filter((e) => !e.unsaved)
        .sort((a, b) => a.createdAt - b.createdAt),
    [ws.endpoints],
  );

  // Filter, then group by folder (endpoints without one come first).
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? saved.filter((e) =>
          [e.name, e.definition.url, e.definition.method, e.folder ?? ""].some(
            (field) => field.toLowerCase().includes(q),
          ),
        )
      : saved;

    const byFolder = new Map<string, Endpoint[]>();
    for (const e of matches) {
      const key = e.folder?.trim() || NO_FOLDER;
      byFolder.set(key, [...(byFolder.get(key) ?? []), e]);
    }
    return [...byFolder.entries()].sort(([a], [b]) =>
      a === NO_FOLDER ? -1 : b === NO_FOLDER ? 1 : a.localeCompare(b),
    );
  }, [saved, query]);

  const matchCount = groups.reduce((n, [, list]) => n + list.length, 0);

  return (
    <div className="flex max-h-[45%] min-h-0 flex-col border-border border-t p-2">
      <div className="flex h-8 shrink-0 items-center justify-between px-2">
        <span className="font-medium text-foreground text-xs">Endpoints</span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {query ? `${matchCount} / ${saved.length}` : saved.length}
        </span>
      </div>

      {saved.length > 0 && (
        <div className="relative mb-1 shrink-0 px-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Filter endpoints"
            className="h-7 border-0 pl-7 text-xs focus-visible:border-0 focus-visible:ring-0"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter endpoints"
            value={query}
          />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {groups.map(([folder, list]) => (
          <div key={folder || "__none__"}>
            {folder !== NO_FOLDER && (
              <div className="mt-1 flex h-6 items-center gap-1.5 px-2 text-[11px] text-muted-foreground">
                <Folder className="size-3" />
                <span className="truncate">{folder}</span>
              </div>
            )}
            <div className="space-y-0.5">
              {list.map((endpoint) => (
                <EndpointRow
                  actions={actions}
                  endpoint={endpoint}
                  key={endpoint.id}
                  onCanvasNodeId={graph.ownNodeByEndpoint.get(endpoint.id)}
                  readOnly={graph.readOnly}
                />
              ))}
            </div>
          </div>
        ))}

        {saved.length === 0 && (
          <p className="px-2 py-4 text-center text-muted-foreground text-xs">
            No saved endpoints yet. Save a request in the editor first.
          </p>
        )}
        {saved.length > 0 && matchCount === 0 && (
          <p className="px-2 py-4 text-center text-muted-foreground text-xs">
            No endpoints match “{query}”.
          </p>
        )}
      </div>
    </div>
  );
}

function EndpointRow({
  endpoint,
  onCanvasNodeId,
  readOnly,
  actions,
}: {
  endpoint: Endpoint;
  onCanvasNodeId?: string;
  readOnly: boolean;
  actions: NodeActions;
}) {
  const draggable = !readOnly && !onCanvasNodeId;

  return (
    <div
      className={cn(
        "group flex h-8 items-center gap-1 rounded-md pr-1 pl-1 transition-colors hover:bg-accent/50",
        draggable && "cursor-grab active:cursor-grabbing",
      )}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData(ENDPOINT_DRAG_TYPE, endpoint.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      title={draggable ? "Drag onto the canvas" : endpoint.definition.url}
    >
      <GripVertical
        aria-hidden
        className={cn(
          "size-3 shrink-0 text-muted-foreground/50",
          !draggable && "invisible",
        )}
      />
      <span
        className={cn(
          "w-11 shrink-0 font-semibold text-[11px] leading-none",
          methodStyle(endpoint.definition.method),
        )}
      >
        {endpoint.definition.method}
      </span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground text-xs group-hover:text-foreground">
        {withoutMethod(endpoint.name, endpoint.definition.method)}
      </span>

      {onCanvasNodeId ? (
        <Tooltip>
          <TooltipTrigger
            delay={0}
            render={
              <Button
                aria-label={`Show ${endpoint.name} on the canvas`}
                className="h-6 shrink-0 gap-1 px-1.5 text-[11px] text-muted-foreground"
                onClick={() => actions.focus(onCanvasNodeId)}
                size="sm"
                variant="ghost"
              >
                <Crosshair className="size-3" />
                On canvas
              </Button>
            }
          />
          <TooltipContent side="left">Show it on the canvas</TooltipContent>
        </Tooltip>
      ) : (
        <Tooltip>
          <TooltipTrigger
            delay={0}
            render={
              <Button
                aria-label={`Add ${endpoint.name} to canvas`}
                className="size-6 shrink-0 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                disabled={readOnly}
                onClick={() => actions.addEndpoint(endpoint.id)}
                size="icon"
                variant="ghost"
              >
                <Plus className="size-3.5" />
              </Button>
            }
          />
          <TooltipContent side="left">
            {readOnly ? "Archived scenarios are read-only" : "Add to canvas"}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
