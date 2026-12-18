"use client";

import { cn } from "cn";
import {
  ChevronRightIcon,
  CopyIcon,
  EllipsisVerticalIcon,
  FolderIcon,
  FolderInputIcon,
  FolderOutputIcon,
  GitBranchIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { isTabDirty, openEndpoint } from "@/lib/request/run-request";
import { makeDraft } from "@/lib/store/w/helpers";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import type { Endpoint, Workspace } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { InlineRename } from "../inline-rename";
import { MethodBadge } from "../method-badge";

const NEW_ENDPOINT_URL = "http://localhost:3000";

/** Every word of the query must appear in the method, name, URL or folder. */
function matches(endpoint: Endpoint, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const d = endpoint.definition;
  const haystack =
    `${d.method} ${endpoint.name} ${d.url} ${endpoint.folder ?? ""}`.toLowerCase();
  return words.every((w) => haystack.includes(w));
}

/** The tab for an endpoint in the active scenario, if one is open. */
const tabFor = (ws: Workspace, endpointId: string) =>
  ws.tabs.find(
    (t) => t.endpointId === endpointId && t.scenarioId === ws.activeScenarioId,
  ) ?? ws.tabs.find((t) => t.endpointId === endpointId);

export function EndpointRightbar() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const createEndpoint = useWorkspaceStore((s) => s.createEndpoint);
  const renameFolder = useWorkspaceStore((s) => s.renameFolder);

  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [movingId, setMovingId] = useState<string | null>(null);
  const [forkingId, setForkingId] = useState<string | null>(null);

  const saved = useMemo(
    () =>
      Object.values(ws?.endpoints ?? {})
        .filter((e) => !e.unsaved)
        .sort((a, b) => a.createdAt - b.createdAt),
    [ws?.endpoints],
  );
  const folders = useMemo(
    () =>
      [...new Set(saved.flatMap((e) => (e.folder ? [e.folder] : [])))].sort(
        (a, b) => a.localeCompare(b),
      ),
    [saved],
  );

  if (!ws) return null;

  const visible = saved.filter((e) => matches(e, query));
  const searching = query.trim() !== "";
  const loose = visible.filter((e) => !e.folder);
  const grouped = folders
    .map((folder) => ({
      endpoints: visible.filter((e) => e.folder === folder),
      folder,
    }))
    .filter((g) => g.endpoints.length > 0);

  const createNamed = () => {
    const id = createEndpoint(ws.id, {
      definition: makeDraft("GET", NEW_ENDPOINT_URL),
      name: "New endpoint",
    });
    openEndpoint(ws.id, id);
    setQuery("");
    setRenamingId(id);
  };

  const toggleFolder = (folder: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(folder)) next.delete(folder);
      else next.add(folder);
      return next;
    });

  const row = (endpoint: Endpoint) => (
    <EndpointRow
      endpoint={endpoint}
      key={endpoint.id}
      onFork={() => setForkingId(endpoint.id)}
      onMove={() => setMovingId(endpoint.id)}
      onRenameEnd={() => setRenamingId(null)}
      onRenameStart={() => setRenamingId(endpoint.id)}
      renaming={renamingId === endpoint.id}
      ws={ws}
    />
  );

  return (
    <Sidebar
      className="h-[calc(100svh-var(--footer-height))] border-none"
      collapsible="offcanvas"
      side="right"
    >
      <SidebarHeader className="pb-0">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search endpoints"
            className="h-7 border-0 bg-transparent pr-7 pl-7 text-xs focus-visible:border-0 focus-visible:ring-0"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Search endpoints"
            value={query}
          />
          {searching && (
            <button
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setQuery("")}
              type="button"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="font-semibold text-[10px] text-sidebar-foreground/70 uppercase">
            Endpoints
            {saved.length > 0 && (
              <span className="ml-1 font-normal tabular-nums">
                {searching ? `${visible.length}/${saved.length}` : saved.length}
              </span>
            )}
          </SidebarGroupLabel>
          <SidebarGroupAction onClick={createNamed} title="New endpoint">
            <PlusIcon />
            <span className="sr-only">New endpoint</span>
          </SidebarGroupAction>

          <SidebarGroupContent>
            {saved.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-2 py-6 text-center">
                <p className="text-xs">No endpoints yet</p>
                <p className="text-[11px] text-muted-foreground">
                  Saved requests appear here.
                </p>
                <Button onClick={createNamed} size="sm" variant="outline">
                  <PlusIcon className="size-3.5" />
                  New endpoint
                </Button>
              </div>
            ) : visible.length === 0 ? (
              <p className="px-2 py-6 text-center text-muted-foreground text-xs">
                No endpoints match “{query.trim()}”
              </p>
            ) : (
              <SidebarMenu className="gap-0.5">
                {grouped.map(({ folder, endpoints }) => {
                  const open = searching || !collapsed.has(folder);
                  return (
                    <SidebarMenuItem key={`folder:${folder}`}>
                      {renamingFolder === folder ? (
                        <div className="flex h-7 items-center gap-1.5 px-2">
                          <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
                          <InlineRename
                            className="w-full"
                            label="Folder name"
                            onCancel={() => setRenamingFolder(null)}
                            onCommit={(next) => {
                              renameFolder(ws.id, folder, next);
                              setCollapsed((prev) => {
                                const s = new Set(prev);
                                if (s.delete(folder)) s.add(next);
                                return s;
                              });
                              setRenamingFolder(null);
                            }}
                            value={folder}
                          />
                        </div>
                      ) : (
                        <SidebarMenuButton
                          aria-expanded={open}
                          className="text-muted-foreground text-xs"
                          onClick={() => toggleFolder(folder)}
                          onDoubleClick={() => setRenamingFolder(folder)}
                          onKeyDown={(e) => {
                            if (e.key === "F2") {
                              e.preventDefault();
                              setRenamingFolder(folder);
                            }
                          }}
                          size="sm"
                          title="Double-click to rename"
                        >
                          <ChevronRightIcon
                            className={cn(
                              "size-3! transition-transform",
                              open && "rotate-90",
                            )}
                          />
                          <FolderIcon className="size-3.5!" />
                          <span>{folder}</span>
                        </SidebarMenuButton>
                      )}
                      {open && (
                        <SidebarMenu className="mt-0.5 ml-3 gap-0.5 border-sidebar-border border-l pl-1">
                          {endpoints.map(row)}
                        </SidebarMenu>
                      )}
                    </SidebarMenuItem>
                  );
                })}
                {loose.map(row)}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />

      <MoveToFolderDialog
        endpointId={movingId}
        folders={folders}
        onClose={() => setMovingId(null)}
        ws={ws}
      />
      <ForkDialog
        endpointId={forkingId}
        onClose={() => setForkingId(null)}
        ws={ws}
      />
    </Sidebar>
  );
}

function EndpointRow({
  ws,
  endpoint,
  renaming,
  onRenameStart,
  onRenameEnd,
  onMove,
  onFork,
}: {
  ws: Workspace;
  endpoint: Endpoint;
  renaming: boolean;
  onRenameStart: () => void;
  onRenameEnd: () => void;
  onMove: () => void;
  onFork: () => void;
}) {
  const renameEndpoint = useWorkspaceStore((s) => s.renameEndpoint);
  const deleteEndpoint = useWorkspaceStore((s) => s.deleteEndpoint);
  const restoreEndpoint = useWorkspaceStore((s) => s.restoreEndpoint);
  const duplicateEndpoint = useWorkspaceStore((s) => s.duplicateEndpoint);
  const setEndpointFolder = useWorkspaceStore((s) => s.setEndpointFolder);
  const resetDraft = useWorkspaceStore((s) => s.resetDraft);

  const activeTab = ws.tabs.find((t) => t.id === ws.activeTabId);
  const isActive = activeTab?.endpointId === endpoint.id;
  const tab = tabFor(ws, endpoint.id);
  const dirty = tab ? isTabDirty(ws, tab.id) : false;
  const method = tab
    ? (ws.drafts[tab.id]?.draft.method ?? endpoint.definition.method)
    : endpoint.definition.method;

  const remove = () => {
    const deleted = deleteEndpoint(ws.id, endpoint.id);
    if (!deleted) return;
    toast(`Deleted “${endpoint.name}”`, {
      action: {
        label: "Undo",
        onClick: () => restoreEndpoint(ws.id, deleted),
      },
    });
  };

  if (renaming) {
    return (
      <SidebarMenuItem>
        <div className="flex h-7 items-center gap-1.5 px-2">
          <MethodBadge className="w-7" method={method} />
          <InlineRename
            className="w-full"
            label="Endpoint name"
            onCancel={onRenameEnd}
            onCommit={(next) => {
              renameEndpoint(ws.id, endpoint.id, next);
              onRenameEnd();
            }}
            value={endpoint.name}
          />
        </div>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-current={isActive ? "page" : undefined}
        className="text-xs"
        isActive={isActive}
        onClick={() => openEndpoint(ws.id, endpoint.id)}
        onDoubleClick={onRenameStart}
        onKeyDown={(e) => {
          if (e.key === "F2") {
            e.preventDefault();
            onRenameStart();
          }
        }}
        size="sm"
        title={`${endpoint.definition.url}\nDouble-click to rename`}
      >
        <MethodBadge className="w-7" method={method} />
        <span>{endpoint.name}</span>
      </SidebarMenuButton>
      {dirty && (
        <span
          aria-label="Unsaved changes"
          className="pointer-events-none absolute top-1/2 right-2 size-1.5 -translate-y-1/2 rounded-full bg-foreground/60 group-focus-within/menu-item:hidden group-hover/menu-item:hidden"
          role="img"
        />
      )}

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuAction
              aria-label={`Actions for ${endpoint.name}`}
              className="data-popup-open:opacity-100"
              showOnHover
            >
              <EllipsisVerticalIcon />
            </SidebarMenuAction>
          }
        />
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-[10px]">
              Endpoint
            </DropdownMenuLabel>
            <DropdownMenuItem className="text-xs" onClick={onRenameStart}>
              <PencilIcon className="size-3" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-xs"
              onClick={() => duplicateEndpoint(ws.id, endpoint.id)}
            >
              <CopyIcon className="size-3" />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs" onClick={onMove}>
              <FolderInputIcon className="size-3" />
              Move to folder…
            </DropdownMenuItem>
            {endpoint.folder && (
              <DropdownMenuItem
                className="text-xs"
                onClick={() => setEndpointFolder(ws.id, endpoint.id, null)}
              >
                <FolderOutputIcon className="size-3" />
                Remove from folder
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="text-xs"
              disabled={!dirty}
              onClick={() => {
                if (tab) resetDraft(ws.id, tab.id);
              }}
            >
              <RotateCcwIcon className="size-3" />
              Discard changes
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs" onClick={onFork}>
              <GitBranchIcon className="size-3" />
              Fork scenario…
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-xs"
            onClick={remove}
            variant="destructive"
          >
            <Trash2Icon className="size-3" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

function MoveToFolderDialog({
  ws,
  endpointId,
  folders,
  onClose,
}: {
  ws: Workspace;
  endpointId: string | null;
  folders: string[];
  onClose: () => void;
}) {
  const setEndpointFolder = useWorkspaceStore((s) => s.setEndpointFolder);
  const endpoint = endpointId ? ws.endpoints[endpointId] : undefined;

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open={endpoint !== undefined}
    >
      <DialogContent className="sm:max-w-[340px]">
        <DialogHeader>
          <DialogTitle>Move to folder</DialogTitle>
          <DialogDescription>
            Pick a folder for “{endpoint?.name}”, or type a new name. Leave it
            empty to take it out of its folder.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!endpoint) return;
            const folder = String(
              new FormData(e.currentTarget).get("folder") ?? "",
            );
            setEndpointFolder(ws.id, endpoint.id, folder);
            onClose();
          }}
        >
          <FieldGroup className="mb-3">
            <Field>
              <Label htmlFor="endpoint-folder">Folder</Label>
              <Input
                autoComplete="off"
                autoFocus
                defaultValue={endpoint?.folder ?? ""}
                id="endpoint-folder"
                list="endpoint-folders"
                name="folder"
                placeholder="e.g. Payments"
              />
              <datalist id="endpoint-folders">
                {folders.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline">Cancel</Button>} />
            <Button type="submit">Move</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ForkDialog({
  ws,
  endpointId,
  onClose,
}: {
  ws: Workspace;
  endpointId: string | null;
  onClose: () => void;
}) {
  const fork = useWorkspaceStore((s) => s.fork);
  const endpoint = endpointId ? ws.endpoints[endpointId] : undefined;

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open={endpoint !== undefined}
    >
      <DialogContent className="sm:max-w-[340px]">
        <DialogHeader>
          <DialogTitle>Fork scenario</DialogTitle>
          <DialogDescription>
            Create a new scenario starting from “{endpoint?.name}”.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!endpoint) return;
            const name = String(
              new FormData(e.currentTarget).get("name") ?? "",
            ).trim();
            if (!name) return;
            // Forking works from a tab, so make sure one is open.
            openEndpoint(ws.id, endpoint.id);
            const w = useWorkspaceStore.getState().workspaces[ws.id];
            const tab = w ? tabFor(w, endpoint.id) : undefined;
            if (tab) fork(ws.id, { tabId: tab.id }, name);
            onClose();
          }}
        >
          <FieldGroup className="mb-3">
            <Field>
              <Label htmlFor="fork-endpoint">Scenario name</Label>
              <Input
                autoComplete="off"
                autoFocus
                defaultValue={`Fork of ${endpoint?.name ?? ""}`}
                id="fork-endpoint"
                name="name"
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline">Cancel</Button>} />
            <Button type="submit">Fork</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
