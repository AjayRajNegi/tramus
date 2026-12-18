import {
  normalizeDraft,
  revokeResponseUrl,
  stripFileContents,
} from "./helpers";
import type { Authorization } from "./tab.store.types";
import type {
  DraftSeed,
  EndpointId,
  NodeId,
  NodeOutcome,
  RecordRequestInput,
  ScenarioId,
  Tab,
  TabId,
  TimelineNode,
  Workspace,
  WorkspaceId,
  WorkspaceStore,
} from "./types";

export const MAIN_SCENARIO_ID = "main";
export const MAX_SCENARIOS = 20;

/**
 * A new, empty workspace: no endpoints and no tabs, so the editor shows its
 * onboarding screen.
 */
export function createWorkspaceData(
  id: WorkspaceId,
  name: string,
  createdAt = Date.now(),
): Workspace {
  return {
    activeEnvironmentId: null,
    activeScenarioId: MAIN_SCENARIO_ID,
    activeTabId: null,
    authorization: emptyAuthorization(),
    createdAt,
    drafts: {},
    endpoints: {},
    environments: {},
    id,
    name,
    nodes: {},
    positionOverrides: {},
    scenarios: {
      [MAIN_SCENARIO_ID]: {
        archived: false,
        createdAt,
        forkedFromNodeId: null,
        headNodeId: null,
        id: MAIN_SCENARIO_ID,
        name: "main",
      },
    },
    tabs: [],
  };
}

const emptyAuthorization = (): Authorization => ({
  password: "",
  token: "",
  type: "none",
  username: "",
});

/**
 * Fill in fields added after a workspace was persisted, so older saved data
 * keeps loading. Mutates in place.
 */
export function upgradeWorkspace(w: Workspace): void {
  w.environments ??= {};
  if (w.activeEnvironmentId === undefined) w.activeEnvironmentId = null;
  if (w.activeEnvironmentId && !w.environments[w.activeEnvironmentId]) {
    w.activeEnvironmentId = null;
  }
  w.authorization ??= emptyAuthorization();
  repairNodeEndpointIds(w);
  mergeDuplicateNodes(w);
}

/**
 * The canvas used to record a tab id as a node's endpointId. Map those back to
 * the tab's endpoint where the tab still exists.
 */
function repairNodeEndpointIds(w: Workspace): void {
  for (const n of Object.values(w.nodes)) {
    if (w.endpoints[n.endpointId]) continue;
    const tab = w.tabs.find((t) => t.id === n.endpointId);
    if (tab && w.endpoints[tab.endpointId]) n.endpointId = tab.endpointId;
  }
}

/**
 * A scenario holds one node per endpoint. Older data recorded a new node for
 * every send; fold those into the earliest node, which keeps its place in the
 * chain and takes the latest request and outcome.
 */
function mergeDuplicateNodes(w: Workspace): void {
  const groups = new Map<string, TimelineNode[]>();
  for (const n of Object.values(w.nodes)) {
    const key = `${n.scenarioId}\u0000${n.endpointId}`;
    const group = groups.get(key) ?? [];
    group.push(n);
    groups.set(key, group);
  }

  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => a.createdAt - b.createdAt);
    const [keep, ...dupes] = group;
    const latest = group[group.length - 1];
    if (!keep || !latest) continue;

    keep.requestSnapshot = latest.requestSnapshot;
    keep.outcome = latest.outcome;
    keep.requestId = latest.requestId;

    for (const dupe of dupes) {
      // Children and scenario heads fall back to the dupe's parent; tabs and
      // replays point at the surviving node for the same endpoint.
      for (const t of w.tabs)
        if (t.lastNodeId === dupe.id) t.lastNodeId = keep.id;
      for (const n of Object.values(w.nodes)) {
        if (n.replayOf === dupe.id) n.replayOf = keep.id;
      }
      removeNodeIn(w, dupe.id);
    }
  }
}

/** The node that represents `endpointId` in a scenario, if it has one. */
export function findScenarioNode(
  w: Workspace,
  scenarioId: ScenarioId,
  endpointId: EndpointId,
): TimelineNode | undefined {
  return Object.values(w.nodes).find(
    (n) => n.scenarioId === scenarioId && n.endpointId === endpointId,
  );
}

export function requireWs(s: WorkspaceStore, id: WorkspaceId): Workspace {
  const w = s.workspaces[id];
  if (!w) throw new Error(`Unknown workspace: ${id}`);
  return w;
}

export function createNode(
  w: Workspace,
  scenarioId: ScenarioId,
  parentId: NodeId | null,
  input: RecordRequestInput,
  outcome: NodeOutcome = { state: "pending" },
): NodeId {
  const id = crypto.randomUUID();
  w.nodes[id] = {
    createdAt: Date.now(),
    endpointId: input.endpointId,
    id,
    outcome,
    parentId,
    replayOf: input.replayOf,
    requestId: input.requestId,
    requestSnapshot: stripFileContents(input.snapshot),
    scenarioId,
  };
  return id;
}

export function resolveNodeIn(
  w: Workspace | undefined,
  id: NodeId,
  outcome: NodeOutcome,
): void {
  const node = w?.nodes[id];
  if (node?.outcome.state !== "pending") return;
  node.outcome = outcome;
}

export function removeNodeIn(w: Workspace, id: NodeId): void {
  const removed = w.nodes[id];
  if (!removed) return;
  const fallback = removed.parentId;

  delete w.nodes[id];
  for (const n of Object.values(w.nodes)) {
    if (n.parentId === id) n.parentId = fallback;
    if (n.replayOf === id) n.replayOf = undefined;
  }
  for (const sc of Object.values(w.scenarios)) {
    if (sc.headNodeId === id) sc.headNodeId = fallback;
    if (sc.forkedFromNodeId === id) sc.forkedFromNodeId = fallback;
  }
  for (const t of w.tabs) {
    if (t.lastNodeId === id) t.lastNodeId = fallback;
  }
  delete w.positionOverrides[id];
}

export function failPendingNodes(w: Workspace): void {
  for (const n of Object.values(w.nodes)) {
    if (n.outcome.state === "pending") {
      n.outcome = {
        message: "Interrupted before a response was received",
        state: "error",
      };
    }
  }
}

export function openTabIn(
  w: Workspace,
  endpointId: EndpointId,
  scenarioId: ScenarioId,
  seed?: DraftSeed,
): TabId | null {
  const endpoint = w.endpoints[endpointId];
  if (!endpoint || !w.scenarios[scenarioId]) return null;

  const existing = w.tabs.find(
    (t) => t.endpointId === endpointId && t.scenarioId === scenarioId,
  );
  if (existing) {
    w.activeTabId = existing.id;
    w.activeScenarioId = scenarioId;
    return existing.id;
  }

  const id = crypto.randomUUID();
  const tab: Tab = { endpointId, id, lastNodeId: null, scenarioId };

  w.tabs.push(tab);
  w.drafts[id] = {
    baseline: normalizeDraft(seed?.baseline ?? endpoint.definition),
    draft: normalizeDraft(seed?.draft ?? endpoint.definition),
    status: "idle",
  };
  w.activeTabId = id;
  w.activeScenarioId = scenarioId;
  return id;
}

export function dropTab(s: WorkspaceStore, w: Workspace, tabId: TabId): void {
  const index = w.tabs.findIndex((t) => t.id === tabId);
  if (index === -1) return;

  w.tabs.splice(index, 1);
  delete w.drafts[tabId];
  revokeResponseUrl(s.responses[tabId]);
  delete s.responses[tabId];

  if (w.activeTabId === tabId) {
    const next = w.tabs[index] ?? w.tabs[index - 1];
    w.activeTabId = next?.id ?? null;
    if (next) w.activeScenarioId = next.scenarioId;
  }
}

export function tabHeadNodeId(w: Workspace, tab: Tab): NodeId | null {
  if (tab.lastNodeId && w.nodes[tab.lastNodeId]) return tab.lastNodeId;
  return w.scenarios[tab.scenarioId]?.headNodeId ?? null;
}
