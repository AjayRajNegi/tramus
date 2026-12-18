import { create } from "zustand";
import type { NodeId } from "@/lib/store/w/types";

export type ForkTarget = { nodeId: NodeId; label: string };

/** Drag-and-drop payload type: an endpoint id dragged from the library. */
export const ENDPOINT_DRAG_TYPE = "application/x-tramus-endpoint";

/** Canvas-only UI state shared by the flow, the sidebar and the dialogs. */
type CanvasUi = {
  forkTarget: ForkTarget | null;
  /** A node to centre on once it appears on the canvas (just added). */
  pendingFocusId: NodeId | null;
  helpOpen: boolean;
};

export const useCanvasUi = create<CanvasUi>(() => ({
  forkTarget: null,
  helpOpen: false,
  pendingFocusId: null,
}));
