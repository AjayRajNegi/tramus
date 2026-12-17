import { createDemoWorkspace } from "../demo";
import {
  clone,
  defaultEndpointName,
  normalizeDraft,
  revokeResponseUrl,
} from "../helpers";
import { createWorkspaceData, dropTab, openTabIn, requireWs } from "../ops";
import type {
  DeletedEndpoint,
  RegistrySlice,
  SliceCreator,
  Workspace,
  WorkspaceStore,
} from "../types";

const clean = (name: string, fallback: string) => name.trim() || fallback;

const cleanFolder = (folder: string | null | undefined) =>
  folder?.trim() || undefined;

function clearRuntime(s: WorkspaceStore, w: Workspace) {
  for (const tab of w.tabs) {
    revokeResponseUrl(s.responses[tab.id]);
    delete s.responses[tab.id];
  }
  for (const nodeId of Object.keys(w.nodes)) delete s.collapsed[nodeId];
}

export const createRegistrySlice: SliceCreator<RegistrySlice> = (set, get) => {
  const first = createWorkspaceData(crypto.randomUUID(), "My workspace");

  const replaceContents = (id: string, build: (w: Workspace) => Workspace) => {
    const existing = get().workspaces[id];
    if (!existing) return;
    for (const tab of existing.tabs) get().abortRequest(tab.id);

    set((s) => {
      const target = s.workspaces[id];
      if (!target) return;
      clearRuntime(s, target);
      s.workspaces[id] = build(target);
      if (s.activeWorkspaceId === id) s.selectedNodeId = null;
    });
  };

  return {
    activeWorkspaceId: first.id,

    createEndpoint: (wsId, { name, definition, unsaved, folder }) => {
      const id = crypto.randomUUID();
      set((s) => {
        const w = requireWs(s, wsId);
        w.endpoints[id] = {
          createdAt: Date.now(),
          definition: normalizeDraft(definition),
          folder: cleanFolder(folder),
          id,
          name: name?.trim() || defaultEndpointName(definition),
          unsaved: unsaved || undefined,
        };
      });
      return id;
    },

    createWorkspace: (name) => {
      const id = crypto.randomUUID();
      set((s) => {
        s.workspaces[id] = createWorkspaceData(
          id,
          clean(name, "Untitled workspace"),
        );
        s.activeWorkspaceId = id;
        s.selectedNodeId = null;
      });
      return id;
    },

    deleteEndpoint: (wsId, id) => {
      const w = get().workspaces[wsId];
      const endpoint = w?.endpoints[id];
      if (!w || !endpoint) return null;

      const deleted: DeletedEndpoint = {
        activeTabId: w.activeTabId,
        endpoint: clone(endpoint),
        tabs: w.tabs.flatMap((tab, index) => {
          const entry = w.drafts[tab.id];
          return entry && tab.endpointId === id
            ? [{ entry: clone(entry), index, tab: clone(tab) }]
            : [];
        }),
      };
      for (const { tab } of deleted.tabs) get().abortRequest(tab.id);

      set((s) => {
        const target = s.workspaces[wsId];
        if (!target) return;
        for (const { tab } of deleted.tabs) dropTab(s, target, tab.id);
        delete target.endpoints[id];
      });
      return deleted;
    },

    deleteWorkspace: (id) => {
      const { workspaces } = get();
      const target = workspaces[id];
      if (!target || Object.keys(workspaces).length <= 1) return false;

      for (const tab of target.tabs) get().abortRequest(tab.id);

      set((s) => {
        const w = s.workspaces[id];
        if (!w) return;
        clearRuntime(s, w);
        delete s.workspaces[id];

        if (s.activeWorkspaceId === id) {
          const next = Object.values(s.workspaces).sort(
            (a, b) => a.createdAt - b.createdAt,
          )[0];
          if (next) s.activeWorkspaceId = next.id;
          s.selectedNodeId = null;
        }
      });
      return true;
    },

    duplicateEndpoint: (wsId, id) => {
      const w = get().workspaces[wsId];
      const source = w?.endpoints[id];
      if (!w || !source) return null;

      const copyId = crypto.randomUUID();
      set((s) => {
        const target = s.workspaces[wsId];
        if (!target) return;
        target.endpoints[copyId] = {
          createdAt: Date.now(),
          definition: clone(source.definition),
          folder: source.folder,
          id: copyId,
          name: `${source.name} copy`,
        };
        openTabIn(target, copyId, target.activeScenarioId);
      });
      return copyId;
    },

    loadDemoData: (id) =>
      replaceContents(id, (w) =>
        createDemoWorkspace(w.id, w.name, w.createdAt),
      ),

    renameEndpoint: (wsId, id, name) =>
      set((s) => {
        const endpoint = s.workspaces[wsId]?.endpoints[id];
        const trimmed = name.trim();
        if (endpoint && trimmed) endpoint.name = trimmed;
      }),

    renameFolder: (wsId, from, to) =>
      set((s) => {
        const w = s.workspaces[wsId];
        const next = cleanFolder(to);
        if (!w || !next) return;
        for (const e of Object.values(w.endpoints)) {
          if (e.folder === from) e.folder = next;
        }
      }),

    renameWorkspace: (id, name) =>
      set((s) => {
        const w = s.workspaces[id];
        const trimmed = name.trim();
        if (w && trimmed) w.name = trimmed;
      }),

    resetWorkspace: (id) =>
      replaceContents(id, (w) =>
        createWorkspaceData(w.id, w.name, w.createdAt),
      ),

    restoreEndpoint: (wsId, deleted) =>
      set((s) => {
        const w = s.workspaces[wsId];
        const { endpoint } = deleted;
        if (!w || w.endpoints[endpoint.id]) return;

        w.endpoints[endpoint.id] = clone(endpoint);
        const tabs = [...deleted.tabs].sort((a, b) => a.index - b.index);
        for (const { tab, index, entry } of tabs) {
          if (!w.scenarios[tab.scenarioId]) continue;
          if (w.tabs.some((t) => t.id === tab.id)) continue;
          w.tabs.splice(Math.min(index, w.tabs.length), 0, clone(tab));
          w.drafts[tab.id] = clone(entry);
        }
        const active = tabs.find((t) => t.tab.id === deleted.activeTabId);
        if (active && w.drafts[active.tab.id]) {
          w.activeTabId = active.tab.id;
          w.activeScenarioId = active.tab.scenarioId;
        }
      }),

    setActiveWorkspace: (id) =>
      set((s) => {
        if (!s.workspaces[id] || s.activeWorkspaceId === id) return;
        s.activeWorkspaceId = id;
        s.selectedNodeId = null;
      }),

    setEndpointFolder: (wsId, id, folder) =>
      set((s) => {
        const endpoint = s.workspaces[wsId]?.endpoints[id];
        if (endpoint) endpoint.folder = cleanFolder(folder);
      }),
    workspaces: { [first.id]: first },
  };
};
