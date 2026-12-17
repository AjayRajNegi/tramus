"use client";

import { cn } from "cn";
import { CopyIcon, PencilIcon, PlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  closeTabs,
  duplicateTab,
  isTabDirty,
  openNewRequest,
} from "@/lib/request/run-request";
import { UNTITLED_REQUEST } from "@/lib/store/w/helpers";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import type { Tab, Workspace } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { EnvironmentSwitcher } from "./environments";
import { InlineRename } from "./inline-rename";
import { MethodBadge } from "./method-badge";

export default function EndpointBar() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);

  if (!ws) return null;

  return (
    <div className="flex items-center bg-muted">
      <ScrollArea className="min-w-0 flex-1">
        <div className="flex items-center">
          {ws.tabs.map((tab, index) => (
            <EditorTab
              index={index}
              key={tab.id}
              onRenameEnd={() => setRenamingTabId(null)}
              onRenameStart={() => setRenamingTabId(tab.id)}
              renaming={renamingTabId === tab.id}
              tab={tab}
              ws={ws}
            />
          ))}
          <Button
            aria-label="New request"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => openNewRequest(ws.id)}
            size="icon"
            title="New request (⌥T)"
            variant="ghost"
          >
            <PlusIcon className="size-4" />
          </Button>
        </div>
      </ScrollArea>
      <div className="shrink-0 border-border border-l px-1">
        <EnvironmentSwitcher />
      </div>
    </div>
  );
}

function EditorTab({
  ws,
  tab,
  index,
  renaming,
  onRenameStart,
  onRenameEnd,
}: {
  ws: Workspace;
  tab: Tab;
  index: number;
  renaming: boolean;
  onRenameStart: () => void;
  onRenameEnd: () => void;
}) {
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const renameEndpoint = useWorkspaceStore((s) => s.renameEndpoint);
  const ref = useRef<HTMLDivElement>(null);

  const isActive = tab.id === ws.activeTabId;
  const endpoint = ws.endpoints[tab.endpointId];
  const draft = ws.drafts[tab.id]?.draft;
  const name = endpoint?.name ?? UNTITLED_REQUEST;
  const unsaved = endpoint?.unsaved ?? false;
  const dirty = isTabDirty(ws, tab.id);
  const method = draft?.method ?? endpoint?.definition.method ?? "GET";

  // Keep the active tab visible when it's opened from elsewhere.
  useEffect(() => {
    if (isActive) {
      ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [isActive]);

  const close = (ids: string[]) => void closeTabs(ws.id, ids);
  const others = ws.tabs.filter((t) => t.id !== tab.id).map((t) => t.id);
  const toRight = ws.tabs.slice(index + 1).map((t) => t.id);

  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <div
            className={cn(
              "group flex h-9 max-w-56 items-center border-border border-r",
              isActive
                ? "bg-background text-foreground"
                : "bg-transparent text-muted-foreground hover:bg-background/60 hover:text-foreground",
            )}
            ref={ref}
          />
        }
      >
        {renaming ? (
          <div className="flex items-center gap-1.5 pr-2 pl-3">
            <MethodBadge method={method} />
            <InlineRename
              className="w-36"
              label="Request name"
              onCancel={onRenameEnd}
              onCommit={(next) => {
                if (endpoint) renameEndpoint(ws.id, endpoint.id, next);
                onRenameEnd();
              }}
              value={name}
            />
          </div>
        ) : (
          <button
            aria-current={isActive ? "page" : undefined}
            className="flex h-full min-w-0 items-center gap-1.5 pr-1.5 pl-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            onAuxClick={(e) => {
              if (e.button === 1) close([tab.id]);
            }}
            onClick={() => setActiveTab(ws.id, tab.id)}
            onDoubleClick={onRenameStart}
            onKeyDown={(e) => {
              if (e.key === "F2") {
                e.preventDefault();
                onRenameStart();
              }
            }}
            title={`${name}${draft?.url ? `\n${draft.url}` : ""}${
              unsaved ? "\nNot saved yet" : ""
            }\nDouble-click to rename`}
            type="button"
          >
            <MethodBadge method={method} />
            <span className={cn("truncate", unsaved && "italic")}>{name}</span>
          </button>
        )}
        <button
          aria-label={
            dirty ? `Close ${name} (unsaved changes)` : `Close ${name}`
          }
          className={cn(
            "group/close relative mr-1.5 flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors",
            "hover:bg-accent hover:text-accent-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
          onClick={() => close([tab.id])}
          title="Close (⌥W)"
          type="button"
        >
          {dirty && (
            <span
              aria-hidden
              className="size-2 rounded-full bg-foreground/70 group-hover:hidden group-focus-visible/close:hidden"
            />
          )}
          <XIcon
            className={cn(
              "size-3.5",
              dirty
                ? "hidden group-hover:block group-focus-visible/close:block"
                : isActive
                  ? "block"
                  : "opacity-0 group-hover:opacity-100 group-focus-visible/close:opacity-100",
            )}
          />
        </button>
      </ContextMenuTrigger>

      <ContextMenuContent>
        <ContextMenuItem disabled={!endpoint} onClick={onRenameStart}>
          <PencilIcon />
          Rename
          <ContextMenuShortcut>F2</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onClick={() => duplicateTab(ws.id, tab.id)}>
          <CopyIcon />
          Duplicate
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => close([tab.id])}>
          Close
          <ContextMenuShortcut>⌥W</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          disabled={others.length === 0}
          onClick={() => close(others)}
        >
          Close others
        </ContextMenuItem>
        <ContextMenuItem
          disabled={toRight.length === 0}
          onClick={() => close(toRight)}
        >
          Close tabs to the right
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() =>
            close(ws.tabs.filter((t) => !isTabDirty(ws, t.id)).map((t) => t.id))
          }
        >
          Close saved tabs
        </ContextMenuItem>
        <ContextMenuItem onClick={() => close(ws.tabs.map((t) => t.id))}>
          Close all
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
