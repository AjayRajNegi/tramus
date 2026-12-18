import type { Node } from "@xyflow/react";

/** Width the auto-layout reserves for each node; the node renders at this width. */
export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 70;

export type ApiNodeData = {
  label: string;
  /** Belongs to an ancestor scenario: shown for context, not editable here. */
  inherited?: boolean;
};

export type ApiNode = Node<ApiNodeData, "api">;
