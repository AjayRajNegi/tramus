import { Handle, type NodeProps, Position } from "@xyflow/react";
import { cn } from "cn";
import type { ApiNode } from "@/lib/helper/canvas/nodes";

export function ApiNodeComponent({ data }: NodeProps<ApiNode>) {
  return (
    <div
      className={cn(
        "flex h-10 w-[220px] items-center justify-center rounded-md border bg-background px-3 text-sm",
        data.inherited && "border-dashed opacity-60",
      )}
      title={
        data.inherited ? `${data.label} (from parent scenario)` : data.label
      }
    >
      <Handle id="top" position={Position.Top} type="source" />
      <span className="min-w-0 truncate text-center">{data.label}</span>
      <Handle id="bottom" position={Position.Bottom} type="source" />
    </div>
  );
}

/** Module-level so React Flow sees a stable object across renders. */
export const nodeTypes = { api: ApiNodeComponent };
