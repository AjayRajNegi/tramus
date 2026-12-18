import { Handle, type NodeProps, Position } from "@xyflow/react";
import { cn } from "cn";
import { Loader2 } from "lucide-react";
import {
  type ApiNode,
  describeOutcome,
  methodStyle,
  withoutMethod,
} from "@/lib/helper/canvas/nodes";
import type { NodeOutcome } from "@/lib/store/w/types";

export function OutcomeIndicator({
  outcome,
  className,
  compact = false,
}: {
  outcome?: NodeOutcome;
  className?: string;
  /** Dot only; the text moves to the tooltip. */
  compact?: boolean;
}) {
  const text = describeOutcome(outcome);
  const state = outcome?.state ?? "planned";

  return (
    <span
      className={cn("flex min-w-0 items-center gap-1", className)}
      title={text}
    >
      {state === "pending" ? (
        <Loader2 aria-hidden className="size-3 shrink-0 animate-spin" />
      ) : (
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-full",
            state === "success" && "bg-emerald-500",
            (state === "failure" || state === "error") && "bg-destructive",
            state === "planned" && "border border-muted-foreground/60",
          )}
        />
      )}
      {compact ? (
        <span className="sr-only">{text}</span>
      ) : (
        <span className="truncate tabular-nums">{text}</span>
      )}
    </span>
  );
}

export function ApiNodeComponent({ data, selected }: NodeProps<ApiNode>) {
  return (
    <div
      className={cn(
        "flex h-[60px] w-[220px] flex-col items-center justify-center gap-1 rounded-md border bg-background px-3 text-sm shadow-xs transition-shadow",
        "group-focus-visible/node:ring-2 group-focus-visible/node:ring-ring",
        data.isHead && "border-primary/50",
        data.inherited && "border-dashed opacity-75",
        selected && "ring-2 ring-primary",
      )}
      title={
        data.inherited
          ? `${data.label} (from ${data.ownerScenario ?? "parent scenario"})`
          : data.url
      }
    >
      {/* Parent connects in at the top; children connect out at the bottom. */}
      <Handle id="top" position={Position.Top} type="target" />

      <div className="flex max-w-full items-center gap-1.5">
        {data.method && (
          <span
            className={cn(
              "shrink-0 font-semibold text-[10px] leading-none",
              methodStyle(data.method),
            )}
          >
            {data.method}
          </span>
        )}
        <span className="min-w-0 truncate font-medium leading-tight">
          {withoutMethod(data.label, data.method)}
        </span>
        {data.isHead && (
          <span className="shrink-0 rounded bg-primary/10 px-1 py-px font-medium text-[9px] text-primary uppercase tracking-wide">
            Latest
          </span>
        )}
      </div>

      <OutcomeIndicator
        className="max-w-full text-[11px] text-muted-foreground"
        outcome={data.outcome}
      />

      <Handle id="bottom" position={Position.Bottom} type="source" />
    </div>
  );
}

/** Module-level so React Flow sees a stable object across renders. */
export const nodeTypes = { api: ApiNodeComponent };
