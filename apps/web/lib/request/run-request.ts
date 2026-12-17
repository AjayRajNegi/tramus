import type { TramusRequest } from "@tramus/protocol";
import { httpResponseBuilder } from "@/lib/helper/http-response-builder";
import {
  clone,
  deepEqual,
  makeDraft,
  UNTITLED_REQUEST,
} from "@/lib/store/w/helpers";
import type {
  RequestErrorCode,
  RequestTransport,
} from "@/lib/store/w/response.store.types";
import type { EndpointDraft } from "@/lib/store/w/tab.store.types";
import type {
  EndpointId,
  RequestHandle,
  TabId,
  Workspace,
  WorkspaceId,
} from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { confirmAction } from "@/lib/ui/confirm";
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

/** Returns false when there's nothing to save (no URL yet). */
export function saveTab(wsId: WorkspaceId, tabId: TabId): boolean {
  const draft = store().workspaces[wsId]?.drafts[tabId]?.draft;
  if (!draft?.url.trim()) return false;
  store().markSaved(wsId, tabId);
  return true;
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

/**
 * With a name: create a saved endpoint and open it. Without one: open an
 * unsaved draft tab ("+" / ⌥T), which only joins the endpoint list once saved.
 */
export function openNewRequest(wsId: WorkspaceId, name?: string): void {
  const s = store();
  const w = s.workspaces[wsId];
  if (!w) return;
  const endpointId = s.createEndpoint(wsId, {
    definition: makeDraft("GET", NEW_REQUEST_URL),
    name: name ?? UNTITLED_REQUEST,
    unsaved: !name,
  });
  s.openTab(wsId, { endpointId, scenarioId: w.activeScenarioId });
}

/** URL of the sample API built into the app (app/api/sample). */
export function sampleRequestUrl(): string {
  const origin =
    typeof window === "undefined" ? "http://localhost:3000" : location.origin;
  return `${origin}/api/sample/users/1`;
}

/** Onboarding: open a request to the built-in sample API and send it. */
export function openSampleRequest(wsId: WorkspaceId): void {
  const s = store();
  const w = s.workspaces[wsId];
  if (!w) return;
  const endpointId = s.createEndpoint(wsId, {
    definition: makeDraft("GET", sampleRequestUrl()),
    name: "Sample request",
    unsaved: true,
  });
  const tabId = s.openTab(wsId, {
    endpointId,
    scenarioId: w.activeScenarioId,
  });
  if (tabId) void sendTab(wsId, tabId);
}

/** Open a copy of the tab's current request as a new unsaved draft. */
export function duplicateTab(wsId: WorkspaceId, tabId: TabId): void {
  const s = store();
  const w = s.workspaces[wsId];
  const tab = w?.tabs.find((t) => t.id === tabId);
  const entry = w?.drafts[tabId];
  if (!w || !tab || !entry) return;
  const draft: EndpointDraft = clone(entry.draft);
  const source = w.endpoints[tab.endpointId];
  const endpointId = s.createEndpoint(wsId, {
    definition: draft,
    folder: source?.folder,
    name: `${source?.name ?? UNTITLED_REQUEST} copy`,
    unsaved: true,
  });
  s.openTab(wsId, { endpointId, scenarioId: tab.scenarioId });
}

/** Open an endpoint's tab in the active scenario (reusing an open one). */
export function openEndpoint(wsId: WorkspaceId, endpointId: EndpointId): void {
  const s = store();
  const w = s.workspaces[wsId];
  if (!w) return;
  const existing =
    w.tabs.find(
      (t) => t.endpointId === endpointId && t.scenarioId === w.activeScenarioId,
    ) ?? w.tabs.find((t) => t.endpointId === endpointId);
  if (existing) s.setActiveTab(wsId, existing.id);
  else s.openTab(wsId, { endpointId, scenarioId: w.activeScenarioId });
}

export function tabName(w: Workspace, tabId: TabId): string {
  const tab = w.tabs.find((t) => t.id === tabId);
  return (tab && w.endpoints[tab.endpointId]?.name) || UNTITLED_REQUEST;
}

export function isTabDirty(w: Workspace | undefined, tabId: TabId): boolean {
  const entry = w?.drafts[tabId];
  return entry ? !deepEqual(entry.draft, entry.baseline) : false;
}

/**
 * Close tabs, first asking what to do with unsaved changes. Resolves false if
 * the user cancelled. Tabs that can't be saved (no URL) stay open.
 */
export async function closeTabs(
  wsId: WorkspaceId,
  tabIds: TabId[],
): Promise<boolean> {
  const w = store().workspaces[wsId];
  if (!w || tabIds.length === 0) return true;

  const dirty = tabIds.filter((id) => isTabDirty(w, id));
  const keep = new Set<TabId>();
  if (dirty.length > 0) {
    const names = dirty.map((id) => `"${tabName(w, id)}"`);
    const choice = await confirmAction({
      actions: [
        { id: "discard", label: "Don't save", variant: "outline" },
        { id: "save", label: dirty.length > 1 ? "Save all" : "Save" },
      ],
      description:
        dirty.length === 1
          ? "Your changes will be lost if you don't save them."
          : `${names.join(", ")} have unsaved changes. They will be lost if you don't save them.`,
      title:
        dirty.length === 1
          ? `Save changes to ${names[0]}?`
          : `Save changes to ${dirty.length} requests?`,
    });
    if (choice === null) return false;
    if (choice === "save") {
      for (const id of dirty) if (!saveTab(wsId, id)) keep.add(id);
    }
  }

  for (const id of tabIds) if (!keep.has(id)) store().closeTab(wsId, id);
  return keep.size === 0;
}

export function closeActiveTab(): void {
  const ref = activeTabRef();
  if (ref) void closeTabs(ref.wsId, [ref.tabId]);
}
