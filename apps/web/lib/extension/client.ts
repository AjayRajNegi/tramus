import {
  BRIDGE_SOURCE_WEB,
  isExtToWeb,
  REQUEST_TIMEOUT_MS,
  type TramusRequest,
  type TramusResult,
} from "@tramus/protocol";

type PendingEntry = {
  resolve: (result: TramusResult) => void;
  timeoutId: ReturnType<typeof setTimeout>;
};

const pending = new Map<string, PendingEntry>();

let listenerAttached = false;

function ensureListener() {
  if (listenerAttached) return;
  listenerAttached = true;

  if (typeof window === "undefined") return;

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin)
      return;
    if (!isExtToWeb(event.data)) return;
    if (event.data.type !== "response") return;

    const entry = pending.get(event.data.id);
    if (entry) {
      clearTimeout(entry.timeoutId);
      pending.delete(event.data.id);
      entry.resolve(event.data.result);
    }
  });
}

export function sendViaExtension(
  request: TramusRequest,
  timeoutMs = REQUEST_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<TramusResult> {
  ensureListener();
  // The bridge id must equal request.id: the background script keys its
  // in-flight controllers by request.id, and abort messages carry this id.
  const id = request.id ?? crypto.randomUUID();
  const outgoing = { ...request, id };

  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve({
        error: { code: "ABORTED", message: "Request aborted" },
        ok: false,
      });
      return;
    }

    const onAbort = () => abortViaExtension(id);
    signal?.addEventListener("abort", onAbort, { once: true });

    const settle = (result: TramusResult) => {
      signal?.removeEventListener("abort", onAbort);
      resolve(result);
    };

    const timeoutId = setTimeout(() => {
      if (pending.delete(id)) {
        signal?.removeEventListener("abort", onAbort);
        postAbort(id);
        resolve({
          error: { code: "TIMEOUT", message: "Request timed out" },
          ok: false,
        });
      }
    }, timeoutMs);

    pending.set(id, { resolve: settle, timeoutId });

    if (typeof window !== "undefined") {
      try {
        window.postMessage(
          {
            id,
            request: outgoing,
            source: BRIDGE_SOURCE_WEB,
            type: "request",
          },
          window.location.origin,
        );
      } catch (error) {
        clearTimeout(timeoutId);
        pending.delete(id);
        settle({
          error: {
            code: "EXTENSION_ERROR",
            message:
              error instanceof Error ? error.message : "Failed to send request",
          },
          ok: false,
        });
      }
    }
  });
}

function postAbort(id: string) {
  try {
    window.postMessage(
      { id, source: BRIDGE_SOURCE_WEB, type: "abort" },
      window.location.origin,
    );
  } catch {
    // Ignore errors
  }
}

export function abortViaExtension(id: string): void {
  if (typeof window === "undefined") return;
  const entry = pending.get(id);
  if (entry) {
    clearTimeout(entry.timeoutId);
    pending.delete(id);
    entry.resolve({
      error: { code: "ABORTED", message: "Request aborted" },
      ok: false,
    });
  }
  postAbort(id);
}
