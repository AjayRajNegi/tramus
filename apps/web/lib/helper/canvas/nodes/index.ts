import type { Node } from "@xyflow/react";
import type { NodeOutcome } from "@/lib/store/w/types";

/** Size the auto-layout reserves for each node; the node renders at this size. */
export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 60;

export type ApiNodeData = {
  /** The endpoint's name. */
  label: string;
  method?: string;
  url?: string;
  outcome?: NodeOutcome;
  /** Belongs to an ancestor scenario: shown for context, not editable here. */
  inherited?: boolean;
  /** Name of the scenario an inherited step belongs to. */
  ownerScenario?: string;
  /** The scenario's latest step: new requests chain onto it. */
  isHead?: boolean;
};

export type ApiNode = Node<ApiNodeData, "api">;

export const METHOD_STYLE: Record<string, string> = {
  DELETE: "text-destructive",
  GET: "text-emerald-600 dark:text-emerald-400",
  PATCH: "text-violet-700 dark:text-violet-400",
  POST: "text-amber-700 dark:text-amber-400",
  PUT: "text-sky-700 dark:text-sky-400",
};

export const methodStyle = (method?: string) =>
  (method && METHOD_STYLE[method]) ?? "text-primary";

/**
 * A name without its leading method, for places that already show the method
 * beside it: auto-named endpoints are called e.g. "GET /users".
 */
export function withoutMethod(name: string, method?: string): string {
  if (!method) return name;
  // Case-sensitive: "GET /users" is an auto-name, "Get users" is the user's.
  const prefix = `${method} `;
  const rest = name.startsWith(prefix) ? name.slice(prefix.length).trim() : "";
  return rest || name;
}

/** Short, readable result of a step, e.g. "200 · 45 ms" or "Not sent yet". */
export function describeOutcome(outcome?: NodeOutcome): string {
  switch (outcome?.state) {
    case "success":
    case "failure":
      return `${outcome.status} · ${Math.round(outcome.durationMs)} ms`;
    case "pending":
      return "Sending…";
    case "error":
      return outcome.message || "Error";
    default:
      return "Not sent yet";
  }
}
