# Editor Roadmap

*Tracks the features the editor (`apps/web/components/layout/editor-shell/`) needs to become usable. Based on an editor review on 2026-12-16 against [PROJECT_REQUIREMENTS.md](./PROJECT_REQUIREMENTS.md).*

Tick items off as they ship. Priority: **P0** = needed for the MVP journey (requirements §2), **P1** = makes daily use smooth, **P2** = polish.

---

## Suggested order

1. ~~Fix editor bugs~~ ✅ (see [Done](#done))
2. ~~Request editor features~~ ✅ (§2)
3. ~~Response pane~~ ✅ (§3)
4. Save workflow: dirty indicators on tabs + close prompts (§4)
5. Mock-side tabs: responses → rules → simulation (§1), plus "Use as mock response"

---

## 1. Core MVP features (from the requirements)

The editor builds **outgoing requests**. The requirements describe defining **mock endpoints**, so this is the biggest gap.

- [ ] **P0** Responses tab: multiple named responses per endpoint (status, headers, body), one marked as default (FR-ED)
- [ ] **P0** Rules tab: IF condition THEN response builder (sources, operators, all/any/not), first match wins, with a rule tester (FR-RL)
- [ ] **P0** Simulation tab: fixed/random latency, error %, every-Nth failure, timeout, seed (FR-SIM)
- [ ] **P0** Path templates (`/users/:id`) with a Path Params table that fills in automatically; split `path` from `url` (new endpoints currently get `path: "http://localhost:3000"`)
- [ ] **P0** Show each scenario's mock base URL with a copy button; toggle between "send to mock" and "send to real URL" (FR-MS)
- [ ] **P0** Scenario actions in the left sidebar: create/fork a scenario there (fork is currently only in the endpoint menu)
- [ ] **P1** Show archived scenarios as visibly different; show which scenario the current tab belongs to
- [ ] **P0** Link the editor to the timeline/request log; at minimum a request history list per endpoint (FR-TL, FR-LG)
- [ ] **P1** Undo/redo within the session (FR-ED)

## 2. Request editor

All done on 2026-12-16 (see [Done](#done)). Follow-ups found while building it:

- [ ] **P2** Variables: per-scenario overrides of environment variables (deferred; workspace environments only for now)
- [ ] **P2** Variables: highlight `{{var}}` inside masked secret fields (they're shown once you press Show)
- [ ] **P2** cURL import: read `-F 'file=@path'` uploads (the field is created as a file row, but the local file can't be read from a pasted command)
- [ ] **P2** Code snippets: more languages (Python requests, HTTPie, Node axios)
- [ ] **P2** Set up a test runner for `apps/web` (`bun test`) and add the cURL / variables / JSON-with-variables tests

## 3. Response pane

Done on 2026-12-16 (see [Done](#done)), except:

- [ ] **P1** "Use as mock response" action. Deferred until the Responses tab (§1) exists, so the two are designed together.

Follow-ups found while building it:

- [ ] **P2** Timing: record DNS / connect / TLS for extension requests (needs webRequest timing, extension task T-015); direct requests only get them when the server sends `Timing-Allow-Origin`
- [ ] **P2** Safe HTML preview of HTML responses in a sandboxed iframe (extension task T-013)
- [ ] **P2** Link the error screen's extension prompt to the store listing once it's published (T-021)
- [ ] **P2** Show the redirect chain (only the final URL is known today)

## 4. Tabs, sidebars, UX and polish

- [ ] **P1** Tab bar: method badge and an unsaved-changes dot on each tab
- [ ] **P1** Ask before closing a tab with unsaved changes
- [ ] **P2** Tab right-click menu (close others, duplicate)
- [ ] **P2** Inline rename: double-click a tab or endpoint instead of opening a dialog
- [ ] **P2** "+" tab: open an unsaved draft instead of creating a named endpoint immediately
- [ ] **P1** Endpoint list: method badge for each endpoint
- [ ] **P1** Endpoint list: search and filter
- [ ] **P2** Endpoint list: group endpoints into folders
- [ ] **P2** Endpoint list: add Duplicate to the menu
- [ ] **P1** Confirmation or undo toast for deleting a workspace, deleting an endpoint and Reset
- [ ] **P2** Create-workspace dialog: remove the "Product Catalog" default name
- [ ] **P1** Keyboard access in the sidebars: clicking a workspace or scenario row (`onClick` on `SidebarMenuItem`) doesn't work from the keyboard, and the "⋯" menu only appears on hover (WCAG 2.1 AA)
- [ ] **P1** Empty states and onboarding: empty states for no endpoints and no response, plus a sample "Send your first mock request" (success measure: first request within 60 seconds)
- [ ] **P2** Layout: derive heights from the layout instead of hard-coding `100svh-90px` / `100svh-40px`
- [ ] **P2** Layout: remember panel sizes between sessions
- [x] **P2** Cleanup: new requests use `openNewRequest()` / `makeDraft` instead of the copied draft objects in `endpoint-bar.tsx` and `endpoint-rightbar.tsx`
- [ ] **P2** Cleanup: remove the commented-out code and the unused `_isBinary` in `response-pane.tsx`

---

## Done

Editor bug fixes (2026-12-16):

- [x] Query params were sent twice
- [x] URL bar wiped a typed query string; typing now fills the params table from the URL
- [x] Save button did nothing; it now calls `markSaved` and is enabled only when there are unsaved changes
- [x] Form-data: picking files in the empty last row lost them
- [x] Demo `MOCK_*` data shown when no tab was open; now a "No request open" screen
- [x] Failed requests recorded with an empty id; errors from requests that can't start are now shown
- [x] Deleting an endpoint switched to an out-of-date tab; Delete is greyed out for the last endpoint
- [x] Panel sizes were read as pixels (react-resizable-panels v4); now percentages
- [x] The last tab couldn't be closed
- [x] Tab close control was nested inside a button; middle-click now closes a tab
- [x] Cancel didn't work (abort signal now reaches the extension and the direct fetch)
- [x] Limits unified in `@tramus/protocol` (`MAX_RESPONSE_BYTES`, `MAX_REQUEST_FILE_BYTES`, `REQUEST_TIMEOUT_MS`)
- [x] Cancel button showed on the wrong tab
- [x] Closing a tab mid-request left its timeline entry stuck as pending
- [x] `deleteEndpoint` aborted requests even when it then refused to delete

Request editor features (2026-12-16):

- [x] Workspace environments with `{{variables}}`: substitution when sending, highlighting (green = defined, red = missing), autocomplete after `{{`, resolved value on hover, warning listing missing variables; switcher in the tab bar and a Manage dialog
- [x] Import from cURL by pasting into the URL bar
- [x] Code snippets: cURL and fetch, with copy
- [x] Keyboard shortcuts: ⌘↵ send, ⌘S save, ⌘⇧F prettify, ⌥T new tab, ⌥W close tab (browsers reserve ⌘T / ⌘W)
- [x] Count badges and set/warning dots on the Params / Headers / Body / Auth tabs
- [x] Warning when a GET/HEAD body will be ignored
- [x] Warning when Auth replaces a header set in the Headers tab
- [x] HEAD and OPTIONS methods
- [x] Key-value editor: bulk edit (`key: value` per line, `//` disables)
- [x] Key-value editor: multi-line paste, and `Key: value` paste into an empty key
- [x] Key-value editor: description column
- [x] Key-value editor: header name and value autocomplete
- [x] Key-value editor: drag to reorder (mouse and keyboard, via @dnd-kit)
- [x] Auth: API key (header or query) and "Inherit" from a workspace-level auth
- [x] Body: Raw format picker (Text, XML, HTML, JavaScript, GraphQL) that sets Content-Type and highlighting
- [x] Body: JSON validation and Prettify that tolerate `{{variables}}`
- [x] Body: drag-and-drop files
- [x] Body: inline file-size errors instead of `alert()`
- [x] Form-data editor: restyled with the shared inputs, variables and drop zones

Response pane (2026-12-16):

- [x] Body / Headers / Cookies / Timing tabs, with counts
- [x] Pretty JSON with highlighting and folding; XML and HTML highlighting
- [x] Pretty/Raw toggle, word wrap and search (remembered between sessions)
- [x] Status coloured by class; hover the time for a timing breakdown, hover the size for headers vs body
- [x] Copy body and save to file
- [x] Loading state with spinner, elapsed time and Cancel
- [x] Error screen with a plain-language title, a hint (CORS, local server, mixed content, DNS, TLS, timeout), details and Retry (covers `docs/TODO.md`: map all response errors)
- [x] Shows whether a request went via the extension or directly
- [x] Side-by-side layout toggle (remembered between sessions)
- [x] Timing: time to first byte and download time for both transports; DNS / connect / TLS when the browser exposes them
- [x] Fixed: file and form-data bodies were dropped when sending without the extension
