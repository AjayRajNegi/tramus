import type { TramusRequest } from "@tramus/protocol";
import { httpResponseBuilder } from "@/lib/helper/http-response-builder";
import { makeDraft } from "@/lib/store/w/helpers";
import type {
  RequestErrorCode,
  RequestTransport,
} from "@/lib/store/w/response.store.types";
import type { RequestHandle, TabId, WorkspaceId } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { prettifyJson } from "./json-vars";
import { type SendResult, sendRequest, toTramusRequest } from "./send-request";
import { variableContext } from "./variables";

/*
 * Plain functions over the store (not hooks), so the URL bar and keyboard
 * shortcuts share one implementation and always read fresh state.
 */

function mapErrorCode(code: string): RequestErrorCode {
  switch (code) {
    case "INVALID_REQUEST":
      return "invalid_url";
    case "NETWORK":
      return "network";
    case "TIMEOUT":
      return "timeout";
    case "ABORTED":
      return "aborted";
    default:
      return "unknown";
  }
}

const store = () => useWorkspaceStore.getState();

export function activeTabRef(): { wsId: WorkspaceId; tabId: TabId } | null {
  const s = store();
  const w = s.workspaces[s.activeWorkspaceId];
  return w?.activeTabId ? { tabId: w.activeTabId, wsId: w.id } : null;
}

export async function sendTab(wsId: WorkspaceId, tabId: TabId): Promise<void> {
  const s = store();
  const w = s.workspaces[wsId];
  const draft = w?.drafts[tabId]?.draft;
  if (!w || !draft?.url.trim()) return;
  if (s.responses[tabId]?.phase === "loading") return;

  const startedAt = Date.now();

  let handle: RequestHandle;
  try {
    handle = s.beginRequest(wsId, tabId);
  } catch (e) {
    // No request was registered, so there's no response slot for this
    // error: keep it on the draft, where the URL bar shows it.
    s.setStatus(
      wsId,
      tabId,
      "error",
      e instanceof Error ? e.message : "Failed to start request",
    );
    return;
  }

  let url: string | undefined;
  let transport: RequestTransport | undefined;
  const fail = (code: RequestErrorCode, message: string) => {
    const now = Date.now();
    store().failRequest(tabId, {
      code,
      duration: now - startedAt,
      id: handle.requestId,
      message,
      occurredAt: now,
      transport,
      url,
    });
  };

  let request: TramusRequest;
  try {
    request = {
      ...toTramusRequest(draft, variableContext(w)),
      id: handle.requestId,
    };
    url = request.url;
  } catch {
    fail("invalid_url", "Invalid URL");
    return;
  }

  let result: SendResult;
  try {
    result = await sendRequest(request, { signal: handle.signal });
  } catch (e) {
    fail("unknown", e instanceof Error ? e.message : "Request failed");
    return;
  }
  transport = result.via;

  if (!result.ok) {
    fail(mapErrorCode(result.error.code), result.error.message);
    return;
  }

  try {
    store().completeRequest(
      tabId,
      httpResponseBuilder(
        handle.requestId,
        request,
        result.response,
        startedAt,
        Date.now(),
        { phases: result.phases, transport: result.via },
      ),
    );
  } catch (e) {
    fail(
      "unknown",
      e instanceof Error ? e.message : "Failed to process response",
    );
  }
}

/** Cancels the request's AbortSignal, on whichever transport carries it. */
export function abortTab(tabId: TabId): void {
  store().abortRequest(tabId);
}

export function saveTab(wsId: WorkspaceId, tabId: TabId): void {
  const draft = store().workspaces[wsId]?.drafts[tabId]?.draft;
  if (!draft?.url.trim()) return;
  store().markSaved(wsId, tabId);
}

/** Pretty-print a JSON body; returns false if it isn't valid JSON. */
export function prettifyTabBody(wsId: WorkspaceId, tabId: TabId): boolean {
  const draft = store().workspaces[wsId]?.drafts[tabId]?.draft;
  if (draft?.body.type !== "json" || !draft.body.json.trim()) return false;
  const pretty = prettifyJson(draft.body.json);
  if (pretty === null) return false;
  store().updateDraft(wsId, tabId, (d) => {
    d.body.json = pretty;
  });
  return true;
}

export const NEW_REQUEST_URL = "http://localhost:3000";

/** Create an endpoint with an empty GET request and open it in a new tab. */
export function openNewRequest(wsId: WorkspaceId, name?: string): void {
  const s = store();
  const w = s.workspaces[wsId];
  if (!w) return;
  const endpointId = s.createEndpoint(wsId, {
    definition: makeDraft("GET", NEW_REQUEST_URL),
    name,
  });
  s.openTab(wsId, { endpointId, scenarioId: w.activeScenarioId });
}

export function closeActiveTab(): void {
  const ref = activeTabRef();
  if (ref) store().closeTab(ref.wsId, ref.tabId);
}
