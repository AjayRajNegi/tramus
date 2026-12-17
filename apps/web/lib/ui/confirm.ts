import { create } from "zustand";

export type ConfirmAction = {
  id: string;
  label: string;
  variant?: "default" | "destructive" | "outline";
};

export type ConfirmRequest = {
  title: string;
  description?: string;
  /** Shown right to left after Cancel; the last one is the default (Enter). */
  actions: ConfirmAction[];
};

type ConfirmState = {
  request: (ConfirmRequest & { resolve: (id: string | null) => void }) | null;
};

export const useConfirmStore = create<ConfirmState>(() => ({ request: null }));

/**
 * Ask the user to pick one of `actions`. Resolves with the chosen action's id,
 * or null if they cancel. Needs a <ConfirmHost /> mounted somewhere.
 */
export function confirmAction(request: ConfirmRequest): Promise<string | null> {
  return new Promise((resolve) => {
    // A newer prompt replaces (and cancels) an open one.
    useConfirmStore.getState().request?.resolve(null);
    useConfirmStore.setState({ request: { ...request, resolve } });
  });
}

/** Settle the open prompt. */
export function settleConfirm(id: string | null): void {
  const { request } = useConfirmStore.getState();
  if (!request) return;
  useConfirmStore.setState({ request: null });
  request.resolve(id);
}

/** A single destructive "Are you sure?" prompt. */
export async function confirmDestructive(
  title: string,
  description: string,
  label: string,
): Promise<boolean> {
  const id = await confirmAction({
    actions: [{ id: "confirm", label, variant: "destructive" }],
    description,
    title,
  });
  return id === "confirm";
}
