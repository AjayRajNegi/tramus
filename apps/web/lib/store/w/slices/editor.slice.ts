import {
  buildUrl,
  clone,
  endpointNameFromDraft,
  normalizeDraft,
  UNTITLED_REQUEST,
} from "../helpers";
import { dropTab, openTabIn } from "../ops";
import type { EditorSlice, SliceCreator, TabId } from "../types";

export const createEditorSlice: SliceCreator<EditorSlice> = (set, get) => ({
  closeTab: (wsId, tabId) => {
    if (!get().workspaces[wsId]) return;
    // Abort outside `set`: a nested set would be overwritten by this producer.
    get().abortRequest(tabId);
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      const endpointId = w.tabs.find((t) => t.id === tabId)?.endpointId;
      dropTab(s, w, tabId);
      // An unsaved draft lives only in its tab(s).
      const endpoint = endpointId ? w.endpoints[endpointId] : undefined;
      if (
        endpoint?.unsaved &&
        !w.tabs.some((t) => t.endpointId === endpoint.id)
      ) {
        delete w.endpoints[endpoint.id];
      }
    });
  },

  markSaved: (wsId, tabId, saved) =>
    set((s) => {
      const w = s.workspaces[wsId];
      const entry = w?.drafts[tabId];
      const tab = w?.tabs.find((t) => t.id === tabId);
      if (!w || !entry || !tab) return;

      const next = normalizeDraft(saved ?? entry.draft);
      entry.draft = clone(next);
      entry.baseline = clone(next);
      entry.status = "saved";
      entry.error = undefined;

      const endpoint = w.endpoints[tab.endpointId];
      if (!endpoint) return;
      endpoint.definition = clone(next);
      if (endpoint.unsaved) {
        endpoint.unsaved = false;
        if (endpoint.name === UNTITLED_REQUEST) {
          endpoint.name = endpointNameFromDraft(next);
        }
      }
    }),

  openTab: (wsId, { endpointId, scenarioId, seed }) => {
    const result: { id: TabId | null } = { id: null };
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      result.id = openTabIn(
        w,
        endpointId,
        scenarioId ?? w.activeScenarioId,
        seed,
      );
    });
    return result.id;
  },

  resetDraft: (wsId, tabId, base) =>
    set((s) => {
      const entry = s.workspaces[wsId]?.drafts[tabId];
      if (!entry) return;

      entry.draft = clone(base ?? entry.baseline);
      if (base) entry.baseline = clone(base);
      entry.status = "idle";
      entry.error = undefined;
    }),

  setActiveTab: (wsId, tabId) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      if (tabId === null) {
        w.activeTabId = null;
        return;
      }
      const tab = w.tabs.find((t) => t.id === tabId);
      if (!tab) return;
      w.activeTabId = tab.id;
      w.activeScenarioId = tab.scenarioId;
    }),

  setStatus: (wsId, tabId, status, error) =>
    set((s) => {
      const entry = s.workspaces[wsId]?.drafts[tabId];
      if (!entry) return;
      entry.status = status;
      entry.error = error;
    }),

  updateDraft: (wsId, tabId, recipe) =>
    set((s) => {
      const entry = s.workspaces[wsId]?.drafts[tabId];
      if (!entry) return;

      const previousUrl = entry.draft.url;
      recipe(entry.draft);
      // The URL bar owns the URL while it is being typed (the recipe syncs the
      // params table from it); otherwise the params table owns the query.
      if (entry.draft.url === previousUrl) {
        entry.draft.url = buildUrl(entry.draft.url, entry.draft.params);
      }
      entry.error = undefined;
      if (entry.status === "saved") entry.status = "idle";
    }),
});
