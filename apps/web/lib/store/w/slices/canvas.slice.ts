import { getAncestry } from "../graph";
import {
  createNode,
  findScenarioNode,
  removeNodeIn,
  requireWs,
  resolveNodeIn,
} from "../ops";
import type { CanvasSlice, SliceCreator } from "../types";

export const createCanvasSlice: SliceCreator<CanvasSlice> = (set, get) => ({
  addNode: (wsId, input, opts) => {
    const id = { value: "" };
    set((s) => {
      const w = requireWs(s, wsId);
      const scenario = w.scenarios[w.activeScenarioId];
      if (!scenario) throw new Error(`Unknown scenario: ${w.activeScenarioId}`);
      if (scenario.archived) {
        throw new Error(
          `Scenario "${scenario.name}" is archived and read-only`,
        );
      }

      // Already on this scenario's canvas: select it rather than duplicate it.
      const existing = findScenarioNode(w, scenario.id, input.endpointId);
      if (existing) {
        id.value = existing.id;
        if (s.activeWorkspaceId === wsId) s.selectedNodeId = existing.id;
        return;
      }

      // Chain onto the scenario's latest step, like a sent request does,
      // unless a parent was picked (e.g. dropped onto a node).
      const head =
        scenario.headNodeId && w.nodes[scenario.headNodeId]
          ? scenario.headNodeId
          : null;
      const requested = opts?.parentId;
      const parentId =
        requested === undefined || (requested && !w.nodes[requested])
          ? head
          : requested;

      id.value = createNode(w, scenario.id, parentId, input, {
        state: "planned",
      });
      // Branching off an earlier step doesn't move the scenario forward.
      if (parentId === head) scenario.headNodeId = id.value;
      if (opts?.position) w.positionOverrides[id.value] = opts.position;
      if (s.activeWorkspaceId === wsId) s.selectedNodeId = id.value;
    });
    return id.value;
  },
  collapsed: {},

  detachNodes: (wsId, ids) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      for (const id of ids) {
        const node = w.nodes[id];
        if (node) node.parentId = null;
      }
    }),

  removeNode: (wsId, id) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      removeNodeIn(w, id);
      delete s.collapsed[id];
      if (s.selectedNodeId === id) s.selectedNodeId = null;
    }),

  removeNodes: (wsId, ids) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      for (const id of ids) {
        removeNodeIn(w, id);
        delete s.collapsed[id];
        if (s.selectedNodeId === id) s.selectedNodeId = null;
      }
    }),

  resetPositions: (wsId, ids) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      for (const id of ids) delete w.positionOverrides[id];
    }),

  resolveNode: (wsId, id, outcome) =>
    set((s) => resolveNodeIn(s.workspaces[wsId], id, outcome)),
  selectedNodeId: null,

  selectNode: (id) => set({ selectedNodeId: id }),

  setNodePosition: (wsId, id, pos) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      if (pos) w.positionOverrides[id] = pos;
      else delete w.positionOverrides[id];
    }),

  setNodePositions: (wsId, positions) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      for (const [id, pos] of Object.entries(positions)) {
        if (w.nodes[id]) w.positionOverrides[id] = pos;
      }
    }),

  setParent: (wsId, childId, parentId) => {
    const nodes = get().workspaces[wsId]?.nodes;
    if (!nodes?.[childId]) return false;

    if (parentId !== null) {
      if (parentId === childId || !nodes[parentId]) return false;
      if (getAncestry(nodes, parentId).includes(childId)) return false;
    }

    set((s) => {
      const child = s.workspaces[wsId]?.nodes[childId];
      if (child) child.parentId = parentId;
    });
    return true;
  },

  toggleCollapsed: (id) =>
    set((s) => {
      if (s.collapsed[id]) delete s.collapsed[id];
      else s.collapsed[id] = true;
    }),
});
