import type { Draft } from "immer";
import type { StateCreator } from "zustand";
import type {
  HttpResponse,
  RequestFailure,
  ResponseState,
} from "./response.store.types";
import type {
  Authorization,
  DraftEntry,
  EndpointDraft,
  KeyValue,
} from "./tab.store.types";

export type WorkspaceId = string;
export type EndpointId = string;
export type ScenarioId = string;
export type NodeId = string;
export type TabId = string;
export type EnvironmentId = string;

/** A named set of {{variables}}, e.g. "Local" or "Staging". */
export type Environment = {
  id: EnvironmentId;
  name: string;
  variables: KeyValue[];
  createdAt: number;
};

export type Point = { x: number; y: number };

export type Endpoint = {
  id: EndpointId;
  name: string;
  definition: EndpointDraft;
  createdAt: number;
  /** A "+" draft that hasn't been saved yet: hidden from the endpoint list and
   * discarded when its last tab closes. */
  unsaved?: boolean;
  /** One level of grouping in the endpoint list. */
  folder?: string;
};

/** What deleteEndpoint removed, so an Undo can put it back. */
export type DeletedEndpoint = {
  endpoint: Endpoint;
  tabs: { tab: Tab; index: number; entry: DraftEntry }[];
  activeTabId: TabId | null;
};

export type NodeOutcome =
  /** Placed on the canvas but never sent. */
  | { state: "planned" }
  | { state: "pending" }
  | { state: "success"; status: number; durationMs: number }
  | { state: "failure"; status: number; durationMs: number }
  | { state: "error"; message: string };

export type TimelineNode = {
  id: NodeId;
  parentId: NodeId | null;
  scenarioId: ScenarioId;
  endpointId: EndpointId;
  requestId: string;
  createdAt: number;
  requestSnapshot: EndpointDraft;
  outcome: NodeOutcome;
  replayOf?: NodeId;
};

export type Scenario = {
  id: ScenarioId;
  name: string;
  forkedFromNodeId: NodeId | null;
  headNodeId: NodeId | null;
  archived: boolean;
  createdAt: number;
};

export type Tab = {
  id: TabId;
  endpointId: EndpointId;
  scenarioId: ScenarioId;
  lastNodeId: NodeId | null;
};

export type Workspace = {
  id: WorkspaceId;
  name: string;
  createdAt: number;

  endpoints: Record<EndpointId, Endpoint>;
  scenarios: Record<ScenarioId, Scenario>;
  nodes: Record<NodeId, TimelineNode>;
  activeScenarioId: ScenarioId;
  positionOverrides: Record<NodeId, Point>;

  tabs: Tab[];
  activeTabId: TabId | null;
  drafts: Record<TabId, DraftEntry>;

  environments: Record<EnvironmentId, Environment>;
  activeEnvironmentId: EnvironmentId | null;
  /** Used by requests whose auth type is "inherit". */
  authorization: Authorization;
};

export type RecordRequestInput = {
  endpointId: EndpointId;
  requestId: string;
  snapshot: EndpointDraft;
  replayOf?: NodeId;
};

export type DraftSeed = { draft: EndpointDraft; baseline?: EndpointDraft };

export type ForkSource = { nodeId: NodeId } | { tabId: TabId };
export type ForkResult = { scenarioId: ScenarioId; tabId: TabId | null };

export type RegistrySlice = {
  workspaces: Record<WorkspaceId, Workspace>;
  activeWorkspaceId: WorkspaceId;

  createWorkspace: (name: string) => WorkspaceId;
  renameWorkspace: (id: WorkspaceId, name: string) => void;
  deleteWorkspace: (id: WorkspaceId) => boolean;
  setActiveWorkspace: (id: WorkspaceId) => void;
  resetWorkspace: (id: WorkspaceId) => void;
  loadDemoData: (id: WorkspaceId) => void;

  createEndpoint: (
    wsId: WorkspaceId,
    input: {
      name?: string;
      definition: EndpointDraft;
      unsaved?: boolean;
      folder?: string;
    },
  ) => EndpointId;
  renameEndpoint: (wsId: WorkspaceId, id: EndpointId, name: string) => void;
  deleteEndpoint: (wsId: WorkspaceId, id: EndpointId) => DeletedEndpoint | null;
  restoreEndpoint: (wsId: WorkspaceId, deleted: DeletedEndpoint) => void;
  /** Copy an endpoint's saved definition into a new endpoint and open it. */
  duplicateEndpoint: (wsId: WorkspaceId, id: EndpointId) => EndpointId | null;
  setEndpointFolder: (
    wsId: WorkspaceId,
    id: EndpointId,
    folder: string | null,
  ) => void;
  renameFolder: (wsId: WorkspaceId, from: string, to: string) => void;
};

export type ScenarioSlice = {
  fork: (
    wsId: WorkspaceId,
    from: ForkSource,
    name: string,
    opts?: { openTab?: boolean },
  ) => ForkResult;
  switchScenario: (wsId: WorkspaceId, id: ScenarioId) => void;
  /** Make `nodeId` the step new requests in this scenario chain onto. */
  setScenarioHead: (wsId: WorkspaceId, id: ScenarioId, nodeId: NodeId) => void;
  renameScenario: (wsId: WorkspaceId, id: ScenarioId, name: string) => void;
  archiveScenario: (wsId: WorkspaceId, id: ScenarioId) => void;
  restoreScenario: (wsId: WorkspaceId, id: ScenarioId) => void;
};

export type CanvasSlice = {
  selectedNodeId: NodeId | null;
  collapsed: Record<NodeId, boolean>;

  /**
   * Put an endpoint on the active scenario's canvas. The parent defaults to
   * the scenario's latest step; `position` pins where it is drawn.
   */
  addNode: (
    wsId: WorkspaceId,
    input: RecordRequestInput,
    opts?: { parentId?: NodeId | null; position?: Point },
  ) => NodeId;
  removeNode: (wsId: WorkspaceId, id: NodeId) => void;
  /** Remove several nodes in one update, re-parenting their children. */
  removeNodes: (wsId: WorkspaceId, ids: NodeId[]) => void;
  /** Clear the parent of several nodes in one update. */
  detachNodes: (wsId: WorkspaceId, ids: NodeId[]) => void;
  setParent: (
    wsId: WorkspaceId,
    childId: NodeId,
    parentId: NodeId | null,
  ) => boolean;
  resolveNode: (wsId: WorkspaceId, id: NodeId, outcome: NodeOutcome) => void;

  selectNode: (id: NodeId | null) => void;
  toggleCollapsed: (id: NodeId) => void;
  setNodePosition: (wsId: WorkspaceId, id: NodeId, pos: Point | null) => void;
  /** Drop manual positions so these nodes go back to the auto-layout. */
  resetPositions: (wsId: WorkspaceId, ids: NodeId[]) => void;
  setNodePositions: (
    wsId: WorkspaceId,
    positions: Record<NodeId, Point>,
  ) => void;
};

export type EditorSlice = {
  openTab: (
    wsId: WorkspaceId,
    input: {
      endpointId: EndpointId;
      scenarioId?: ScenarioId;
      seed?: DraftSeed;
    },
  ) => TabId | null;
  closeTab: (wsId: WorkspaceId, tabId: TabId) => void;
  setActiveTab: (wsId: WorkspaceId, tabId: TabId | null) => void;

  updateDraft: (
    wsId: WorkspaceId,
    tabId: TabId,
    recipe: (draft: Draft<EndpointDraft>) => void,
  ) => void;
  resetDraft: (wsId: WorkspaceId, tabId: TabId, base?: EndpointDraft) => void;
  setStatus: (
    wsId: WorkspaceId,
    tabId: TabId,
    status: DraftEntry["status"],
    error?: string,
  ) => void;
  markSaved: (wsId: WorkspaceId, tabId: TabId, saved?: EndpointDraft) => void;
};

export type RequestHandle = {
  requestId: string;
  nodeId: NodeId;
  signal: AbortSignal;
};

export type RequestSlice = {
  responses: Record<TabId, ResponseState>;

  beginRequest: (
    wsId: WorkspaceId,
    tabId: TabId,
    opts?: { replayOf?: NodeId },
  ) => RequestHandle;
  completeRequest: (tabId: TabId, response: HttpResponse) => void;
  failRequest: (tabId: TabId, failure: RequestFailure) => void;
  abortRequest: (tabId: TabId) => void;
  clearResponse: (tabId: TabId) => void;
};

export type EnvironmentSlice = {
  createEnvironment: (wsId: WorkspaceId, name: string) => EnvironmentId | null;
  renameEnvironment: (
    wsId: WorkspaceId,
    id: EnvironmentId,
    name: string,
  ) => void;
  deleteEnvironment: (wsId: WorkspaceId, id: EnvironmentId) => void;
  setActiveEnvironment: (wsId: WorkspaceId, id: EnvironmentId | null) => void;
  setEnvironmentVariables: (
    wsId: WorkspaceId,
    id: EnvironmentId,
    variables: KeyValue[],
  ) => void;
  setWorkspaceAuthorization: (
    wsId: WorkspaceId,
    authorization: Authorization,
  ) => void;
};

export type WorkspaceStore = RegistrySlice &
  EnvironmentSlice &
  ScenarioSlice &
  CanvasSlice &
  EditorSlice &
  RequestSlice;

export type PersistedState = Pick<
  WorkspaceStore,
  "workspaces" | "activeWorkspaceId"
>;

export type SliceCreator<T> = StateCreator<
  WorkspaceStore,
  [["zustand/persist", unknown], ["zustand/immer", never]],
  [],
  T
>;
