# Canvas: bugs and usability improvements

**Scope:** `apps/web/app/canvas/` (`layout.tsx`, `page.tsx`) and the code it depends on:
`lib/helper/canvas/edges`, `lib/store/w/slices/canvas.slice.ts`, `lib/store/w/slices/scenario.slice.ts`, `lib/store/w/ops.ts`, `lib/store/w/graph.ts`.

Line numbers refer to `app/canvas/page.tsx` as it was at review time, unless stated otherwise.

> **Status (2026-12-18):** everything in sections 1 and 2 is done. Deletion (1.6) asks for confirmation; there is still no undo. The blank breadcrumb (1.15) is fixed by a canvas-specific top bar (`components/canvas/canvas-bar.tsx`); the shared `TopBar` is unchanged. Two things behave slightly differently from what's written below: "Replay" (2.2) re-sends the step's tab in the active scenario, so a tab you've edited since sends its current request, not the old snapshot. And "Reset layout" (2.3) clears manual positions for every step on screen, including steps inherited from a parent scenario. Positions are shared between scenarios, so the parent's layout is reset too.

---

## 1. Bugs

Ordered by severity.

### 1.1 "Available endpoints" lists tabs, not endpoints, and stores tab ids as `endpointId` (critical)

```tsx
{Object.entries(drafts).map(([key, record]) => ( ...
  onClick={() => addEndpoint(key, record.draft)}
```

`ws.drafts` is `Record<TabId, DraftEntry>`: one entry per **open editor tab**. So:

- The list shows only endpoints that have an open tab, and shows the same endpoint twice if it is open in two scenarios. Closing a tab makes it disappear from the canvas library.
- `key` is a **tab id**, but it is passed as `endpointId` to `addNode`. Every node added from the canvas points at an endpoint that does not exist.
- Knock-on effect: forking such a node calls `openTabIn(w, node.endpointId, ...)`, which returns `null` because the endpoint is unknown, so the fork silently opens no tab.
- The snapshot is the tab's *unsaved* draft (possibly mid-edit), not the saved endpoint definition.

**Fix:** list `Object.values(ws.endpoints).filter(e => !e.unsaved)` (group by `folder` if you like), and call `addNode(ws.id, { endpointId: e.id, snapshot: stripFileContents(e.definition), requestId })`.

### 1.2 Forked scenarios show an empty canvas (critical)

```ts
Object.entries(storeNodes).filter(([, n]) => n.scenarioId === activeScenarioId)
```

`fork()` creates a scenario whose `headNodeId` / `forkedFromNodeId` is a node that belongs to the **parent** scenario. A new scenario owns zero nodes, so the canvas is empty right after forking, and the node you forked from (and its whole history) is not visible. Because the fork row unmounts with the old node list, the fork dialog also just vanishes. That looks like a crash, not a success.

**Fix:** show the scenario's lineage as well as its own nodes, e.g.
`new Set([...getScenarioHistory(ws, scenarioId), ...ownNodeIds])`, and render the inherited ancestors as read-only or dimmed so the user can see where the branch starts.

### 1.3 Nodes added from the canvas are never linked into the scenario (high)

`canvas.slice.ts:10`: `createNode(w, w.activeScenarioId, null, input)`. The node always gets `parentId: null`, and `scenario.headNodeId` is not advanced. Compare `request.slice.ts:84-90`, which chains to `headNodeId` and moves the head forward. So:

- Every added node becomes a disconnected root, and the user has to wire each one by hand.
- Sending a request from the editor afterwards chains off the *old* head, not the node just placed on the canvas.

**Fix:** default the parent to the scenario head (or the selected node), and decide whether canvas nodes should move the head.

### 1.4 Canvas-added nodes show as "Interrupted" errors after a reload (high)

`createNode` sets `outcome: { state: "pending" }`. Nothing ever resolves a node that was placed rather than sent. On the next load, `failPendingNodes` (`workspace.store.ts:33`) turns every pending node into `{ state: "error", message: "Interrupted before a response was received" }`.

**Fix:** add a `"planned"` / `"idle"` outcome state for nodes that were placed but not sent, and leave it out of `failPendingNodes`.

### 1.5 Deleting a node detaches its children instead of re-parenting them (high)

`removeNodeIn` re-parents children to the removed node's parent (`ops.ts:120-124`). But React Flow deletes the connected edges **first** (`onEdgesDelete`, then `onNodesDelete`: `@xyflow/react` `index.mjs:1142-1147`). The `onEdgesDelete` handler:

1. sets the deleted node's own `parentId` to `null`, so the `fallback` becomes `null`;
2. sets every child's `parentId` to `null`.

By the time `removeNode` runs there is nothing left to re-parent. Deleting a node in the middle of a chain breaks it into separate roots, and any scenario whose `headNodeId` pointed at it loses its head (`fallback` is now `null`).

**Fix:** in `onEdgesDelete`, skip edges whose source or target is being deleted in the same operation. Use `onDelete({ nodes, edges })` (one callback with both lists) or `onBeforeDelete` to filter them out, then call `removeNode` only.

### 1.6 Deleting is instant, permanent, and can rewrite other scenarios (high)

Backspace on a selected node removes it from history for **every** scenario that has it in its lineage (`removeNodeIn` touches all scenarios' `headNodeId` / `forkedFromNodeId`). There is no confirmation and no undo. Easy to do by accident, since Backspace is React Flow's default `deleteKeyCode`.

**Fix:** confirm when the node is an ancestor of another scenario's head, or offer an undo toast (the registry already has the `deleteEndpoint` → `restoreEndpoint` pattern). Consider `deleteKeyCode={["Delete", "Backspace"]}` only when the canvas has focus, or require a modifier.

### 1.7 Dragging several selected nodes only saves one position (medium)

```tsx
onNodeDragStop={(_, node) => setNodePosition(ws.id, node.id, node.position)}
```

With a multi-selection, React Flow moves all of them but only the node under the cursor is saved. On the next store update `useEffect` resets the others to their old positions, so they snap back.

**Fix:** use the third argument: `(_, _node, nodes) => nodes.forEach(n => setNodePosition(ws.id, n.id, n.position))` (better: one batched store action).

### 1.8 Every store change resets React Flow's local state (medium)

```ts
useEffect(() => { setNodes(graph.nodes); setEdges(graph.edges); }, [graph, ...]);
```

`graph` is rebuilt whenever anything in `ws.nodes` or `ws.positionOverrides` changes, including the `setNodePosition` call at the end of each drag. Each rebuild replaces the node objects, so **selection is lost after every drag**, and any in-flight selection or measured state is discarded. If a request resolves (`resolveNode`) while you are dragging, the node jumps back.

**Fix:** merge instead of replacing: keep `selected`, `measured` and `dragging` from the previous React Flow node with the same id. Or drop `useNodesState` and derive nodes straight from the store, applying `onNodesChange` changes to the store (position/select), which is the controlled-flow pattern in the React Flow docs.

### 1.9 Fork errors are unhandled, and the dialog never closes on success (medium)

- `fork()` **throws** when the scenario limit (`MAX_SCENARIOS = 20`) is reached (`scenario.slice.ts:43`). The `onSubmit` handler has no `try/catch`, so the user gets an uncaught error and no message.
- The `<Dialog>` is uncontrolled and nothing closes it after a successful submit. It only disappears because of bug 1.2.
- An empty name returns silently, with no validation message and the submit button still enabled.

**Fix:** controlled `open` state; `try { fork(...); setOpen(false) } catch (e) { setError(e.message) }`; mark the input `required`.

### 1.10 Fork dialog has hard-coded placeholder content (medium)

- `defaultValue="Product Catalog"` is leftover sample text. Every fork is pre-filled with it. Suggest `` `${scenario.name} / ${label}` `` or `"Fork of …"`.
- The submit button says **"Save changes"**; it should say **"Create scenario"** / **"Fork"**.
- `id="name-1"` is the same for every node row. Only one dialog is mounted at a time, so it works today, but use `useId()`.

### 1.11 Sidebar header is mislabeled (low)

The header says **"Workspaces"** / "Choose a workspace." but the count and the list underneath are **scenarios** of the current workspace. Rename it to "Scenarios" / "Switch scenario or fork from a node."

### 1.12 `page.tsx` exports a non-page symbol (low, can break `next build`)

`export const nodeTypes = { api: ApiNodeComponent };`: Next.js App Router type-checks page modules and rejects exports other than `default`, `metadata`, `generateMetadata` and the route-segment config. Make it a module-local `const` (or move it to `lib/helper/canvas/nodes`). Keeping it module-level and stable is correct; only the `export` is the problem.

### 1.13 Unstable sibling order in the auto-layout (low)

`constructGraph` sorts records by `id` (`edges/index.ts:48`). Ids are random UUIDs, so siblings are laid out in random order rather than creation order, and the order is not what the sidebar or timeline show. Sort by `createdAt` (as `getChildrenIndex` already does).

### 1.14 Node width does not match the layout (low)

The layout assumes `NODE_WIDTH = 220`, but `ApiNodeComponent` has no width, so a long URL makes a node wider than its slot and siblings overlap. Give the node a fixed width (`w-[220px]`) and `truncate` the label, with the full URL in `title`.

### 1.15 Minor

- `ws?.nodes ?? {}`, `?? {}` for `positionOverrides` and the others create a new object every render when `ws` is missing, which defeats the `useMemo`s (harmless today only because of the early `return null`). Use module-level empty constants as `selectors.ts` does.
- `onEdgesDelete` / `onNodesDelete` write to the store once per item. Batch them into one `set` to avoid N re-renders and N persistence writes.
- `addEndpoint` and `forkNode` are plain functions that are recreated every render. That is fine now, but the `&&` short-circuit returns `false | string` from an event handler. Use an explicit `if`.
- Archived scenarios are listed and can be switched to, which makes them the active scenario even though nothing else in the app treats them as live. Hide them behind an "Archived" toggle, or make them read-only.
- Dead code: `lib/helper/canvas/nodes/PositionLoggerNode.tsx`, `initialNodes`, its `nodeTypes`, and the empty `edgeTypes` are React Flow template leftovers. `AppNode` is typed from them, so `constructGraph` returns nodes typed as built-in nodes even though they are `type: "api"`.
- `TopBar` reads `workspaceId` / `scenarioId` from route params. `/canvas` has none, so the breadcrumb is blank on this page.

---

## 2. Usability improvements

### 2.1 Make nodes informative

Right now a node is a plain grey box with `METHOD url`. Suggested node content:

- A coloured method badge (reuse `METHOD_STYLE`, which is already defined but only used in the sidebar).
- The endpoint **name** (from `ws.endpoints[endpointId].name`) as the title, with the path as a secondary line.
- An outcome indicator: status code plus a green, red or grey dot for success, failure or error, a spinner for pending, and duration (`outcome.durationMs`).
- A highlight when the node is the scenario **head** or the selected node (`selectedNodeId` already exists in the store, but the canvas does not use it).
- Distinct handles: style the top handle as the input and the bottom handle as the output. Today both are `type="source"` with `ConnectionMode.Loose`, so users can drag top→top or bottom→bottom, which `resolveLink` then silently rejects.

### 2.2 Click a node to do something

There is no `onNodeClick`. Useful actions:

- **Click:** select it (sync with `selectNode`) and show a details panel with the request snapshot and outcome.
- **Double-click:** open it in the editor (`openTab` with `seed: { draft: node.requestSnapshot }`) in the right scenario.
- **Right-click menu:** Fork from here, Replay, Set as head, Detach from parent, Delete. This moves the fork action onto the canvas where the user is already looking.

### 2.3 Canvas controls

- Re-enable `<Controls />` (zoom, fit view, lock) and optionally `<MiniMap />`; both are commented out. Without them there is no visible way to zoom or re-fit after panning away.
- Add a **"Reset layout"** button that clears `positionOverrides` for the scenario (the store already supports `setNodePosition(id, null)`).
- Re-run `fitView` when nodes are added (`fitView` only applies on mount; `key={activeScenarioId}` remounts on scenario switch, but not when a node is added off-screen).
- `snapToGrid` for tidier manual layouts.
- Set `colorMode` from the app theme. React Flow defaults to `"light"`, so the background, edges and handles look wrong in dark mode.

### 2.4 Empty and first-run states

- Show an empty state *inside* the canvas ("Add an endpoint from the right, or send a request in the editor") instead of a blank dotted grid.
- When the workspace has no saved endpoints, link to the editor to create one.
- `if (!ws) return null` renders a blank page before the persisted store hydrates. Show a skeleton or spinner.

### 2.5 Adding endpoints

- Make the "+" button always visible, at least on touch devices and for keyboard users. It is `opacity-0` until hover, so on touch it cannot be discovered.
- Support **drag-and-drop** from the endpoint list onto the canvas, placing the node at the drop point (`screenToFlowPosition`), and dropping onto a node to make it the parent.
- Add search/filter and folder grouping in the endpoint list (`Endpoint.folder` already exists).
- After adding, select and scroll to the new node.

### 2.6 Connections

- Give feedback when a connection is rejected (a cycle, or the wrong handle pair). Currently the line just snaps back.
- Warn or confirm before replacing an existing parent: `setParent` silently swaps it and the old edge vanishes.
- Allow edge reconnection (`onReconnect`) instead of delete-and-redraw.
- Add arrow markers (`markerEnd`) so parent→child direction is visible.

### 2.7 Scenario sidebar

- Inline rename and archive/restore actions per scenario (`renameScenario`, `archiveScenario` and `restoreScenario` already exist in the store and have no UI here).
- Show where a scenario was forked from ("from GET /users in main").
- Clicking a node row in the sidebar should select and centre it on the canvas (`setCenter` / `fitView({ nodes: [id] })`).
- Show the scenario limit (`n / 20`) so the fork failure in 1.9 is predictable.

### 2.8 Keyboard and accessibility

- Add `aria-label="Fork from here"` to the fork icon button; only the tooltip names it now.
- Give the node component a focus ring and an `aria-label`. React Flow nodes can take focus, but this custom node has no visible focus state.
- Document shortcuts (Delete, Shift-drag to box-select, Cmd/Ctrl-click to multi-select) in a small help popover.

### 2.9 Code structure

`page.tsx` is about 430 lines with the node component, flow handlers, scenario tree, fork dialog and endpoint library all inline. Suggested split:

```
app/canvas/page.tsx                 – composition only
components/canvas/flow-canvas.tsx   – ReactFlow + handlers
components/canvas/api-node.tsx      – custom node
components/canvas/scenario-tree.tsx – sidebar tree
components/canvas/fork-dialog.tsx   – controlled dialog, error handling
components/canvas/endpoint-library.tsx
lib/helper/canvas/use-canvas-graph.ts – derived nodes/edges incl. lineage (1.2)
```

This also lets the fork dialog be a single instance rendered once with a `nodeId` prop, instead of one `<Dialog>` per sidebar row.

---

## 3. Suggested order of work

1. **1.1** endpoint library source and `endpointId` (data corruption: fix first, and consider a migration to repair nodes whose `endpointId` is a tab id).
2. **1.2 + 1.3** lineage on the canvas and default parent/head handling: these make forking and building flows actually work.
3. **1.5 + 1.6** delete semantics and undo.
4. **1.4, 1.7, 1.8, 1.9, 1.10**: state and dialog fixes.
5. **2.1–2.3**: informative nodes, click actions, controls.
6. Remaining polish and the refactor in 2.9.
