"use client";

import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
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
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  listWorkspaces,
  selectActiveWorkspace,
  selectWorkspaces,
} from "@/lib/store/w/selectors";
import type { Scenario, Workspace } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { confirmDestructive } from "@/lib/ui/confirm";
import { InlineRename } from "../inline-rename";

const startRenameOnF2 =
  (start: () => void) => (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "F2") {
      e.preventDefault();
      start();
    }
  };

export function EndpointLeftbar() {
  const workspaces = useWorkspaceStore(selectWorkspaces);
  const activeWorkspace = useWorkspaceStore(selectActiveWorkspace);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const sortedWorkspaces = listWorkspaces(workspaces);
  const sortedScenarios = Object.values(activeWorkspace?.scenarios ?? {}).sort(
    (a, b) => a.createdAt - b.createdAt,
  );

  return (
    <Sidebar
      className="h-[calc(100svh-var(--footer-height))] border-none"
      collapsible="offcanvas"
    >
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="font-semibold text-[10px] text-sidebar-foreground/70 uppercase">
            Workspaces
          </SidebarGroupLabel>
          <SidebarGroupAction
            onClick={() => setCreatingWorkspace(true)}
            title="New workspace"
          >
            <PlusIcon />
            <span className="sr-only">New workspace</span>
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {sortedWorkspaces.map((workspace) => (
                <WorkspaceRow
                  canDelete={sortedWorkspaces.length > 1}
                  isActive={workspace.id === activeWorkspace?.id}
                  key={workspace.id}
                  onRenameEnd={() => setRenamingId(null)}
                  onRenameStart={() => setRenamingId(workspace.id)}
                  renaming={renamingId === workspace.id}
                  workspace={workspace}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {activeWorkspace && (
          <SidebarGroup>
            <SidebarGroupLabel className="font-semibold text-[10px] text-sidebar-foreground/70 uppercase">
              Scenarios
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {sortedScenarios.map((scenario) => (
                  <ScenarioRow
                    isActive={activeWorkspace.activeScenarioId === scenario.id}
                    key={scenario.id}
                    onRenameEnd={() => setRenamingId(null)}
                    onRenameStart={() => setRenamingId(scenario.id)}
                    renaming={renamingId === scenario.id}
                    scenario={scenario}
                    wsId={activeWorkspace.id}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarRail />

      <CreateWorkspaceDialog
        onOpenChange={setCreatingWorkspace}
        open={creatingWorkspace}
      />
    </Sidebar>
  );
}

function WorkspaceRow({
  workspace,
  isActive,
  canDelete,
  renaming,
  onRenameStart,
  onRenameEnd,
}: {
  workspace: Workspace;
  isActive: boolean;
  canDelete: boolean;
  renaming: boolean;
  onRenameStart: () => void;
  onRenameEnd: () => void;
}) {
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  const renameWorkspace = useWorkspaceStore((s) => s.renameWorkspace);
  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);
  const deleteWorkspace = useWorkspaceStore((s) => s.deleteWorkspace);

  const reset = async () => {
    const ok = await confirmDestructive(
      `Reset “${workspace.name}”?`,
      "This removes all of its endpoints, open tabs, scenarios, history and environments. It can't be undone.",
      "Reset workspace",
    );
    if (ok) resetWorkspace(workspace.id);
  };

  const remove = async () => {
    const ok = await confirmDestructive(
      `Delete “${workspace.name}”?`,
      "The workspace and everything in it will be deleted. It can't be undone.",
      "Delete workspace",
    );
    if (ok) deleteWorkspace(workspace.id);
  };

  if (renaming) {
    return (
      <SidebarMenuItem className="px-2 py-0.5">
        <InlineRename
          className="w-full"
          label="Workspace name"
          onCancel={onRenameEnd}
          onCommit={(next) => {
            renameWorkspace(workspace.id, next);
            onRenameEnd();
          }}
          value={workspace.name}
        />
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-current={isActive ? "true" : undefined}
        className="text-xs"
        isActive={isActive}
        onClick={() => setActiveWorkspace(workspace.id)}
        onDoubleClick={onRenameStart}
        onKeyDown={startRenameOnF2(onRenameStart)}
        size="sm"
        title="Double-click to rename"
      >
        <span>{workspace.name}</span>
      </SidebarMenuButton>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuAction
              aria-label={`Actions for workspace ${workspace.name}`}
              className="data-popup-open:opacity-100"
              showOnHover
            >
              <EllipsisVerticalIcon />
            </SidebarMenuAction>
          }
        />
        <DropdownMenuContent align="start" className="w-40">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-[10px]">
              Workspace
            </DropdownMenuLabel>
            <DropdownMenuItem className="text-xs" onClick={onRenameStart}>
              <PencilIcon className="size-3" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs" onClick={reset}>
              <RotateCcwIcon className="size-3" />
              Reset…
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-xs"
            disabled={!canDelete}
            onClick={remove}
            variant="destructive"
          >
            <Trash2Icon className="size-3" />
            Delete…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

function ScenarioRow({
  wsId,
  scenario,
  isActive,
  renaming,
  onRenameStart,
  onRenameEnd,
}: {
  wsId: string;
  scenario: Scenario;
  isActive: boolean;
  renaming: boolean;
  onRenameStart: () => void;
  onRenameEnd: () => void;
}) {
  const switchScenario = useWorkspaceStore((s) => s.switchScenario);
  const renameScenario = useWorkspaceStore((s) => s.renameScenario);
  const archiveScenario = useWorkspaceStore((s) => s.archiveScenario);
  const restoreScenario = useWorkspaceStore((s) => s.restoreScenario);

  if (renaming) {
    return (
      <SidebarMenuItem className="px-2 py-0.5">
        <InlineRename
          className="w-full"
          label="Scenario name"
          onCancel={onRenameEnd}
          onCommit={(next) => {
            renameScenario(wsId, scenario.id, next);
            onRenameEnd();
          }}
          value={scenario.name}
        />
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-current={isActive ? "true" : undefined}
        className={
          scenario.archived ? "text-muted-foreground text-xs italic" : "text-xs"
        }
        isActive={isActive}
        onClick={() => switchScenario(wsId, scenario.id)}
        onDoubleClick={onRenameStart}
        onKeyDown={startRenameOnF2(onRenameStart)}
        size="sm"
        title={
          scenario.archived
            ? "Archived · double-click to rename"
            : "Double-click to rename"
        }
      >
        {scenario.archived && <ArchiveIcon className="size-3!" />}
        <span>{scenario.name}</span>
      </SidebarMenuButton>
      {scenario.archived && (
        <SidebarMenuBadge className="right-6 text-[9px] text-muted-foreground uppercase group-focus-within/menu-item:hidden group-hover/menu-item:hidden">
          archived
        </SidebarMenuBadge>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuAction
              aria-label={`Actions for scenario ${scenario.name}`}
              className="data-popup-open:opacity-100"
              showOnHover
            >
              <EllipsisVerticalIcon />
            </SidebarMenuAction>
          }
        />
        <DropdownMenuContent align="start" className="w-40">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-[10px]">
              Scenario
            </DropdownMenuLabel>
            <DropdownMenuItem className="text-xs" onClick={onRenameStart}>
              <PencilIcon className="size-3" />
              Rename
            </DropdownMenuItem>
            {scenario.archived ? (
              <DropdownMenuItem
                className="text-xs"
                onClick={() => restoreScenario(wsId, scenario.id)}
              >
                <ArchiveRestoreIcon className="size-3" />
                Restore
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                className="text-xs"
                onClick={() => archiveScenario(wsId, scenario.id)}
              >
                <ArchiveIcon className="size-3" />
                Archive
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const createWorkspace = useWorkspaceStore((s) => s.createWorkspace);
  const [name, setName] = useState("");

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) setName("");
        onOpenChange(next);
      }}
      open={open}
    >
      <DialogContent className="sm:max-w-[360px]">
        <DialogHeader>
          <DialogTitle>New workspace</DialogTitle>
          <DialogDescription>
            A workspace holds its own endpoints, scenarios and environments.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createWorkspace(name);
            setName("");
            onOpenChange(false);
          }}
        >
          <FieldGroup className="mb-3">
            <Field>
              <Label htmlFor="new-workspace-name">Name</Label>
              <Input
                autoComplete="off"
                autoFocus
                id="new-workspace-name"
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Product Catalog"
                value={name}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline">Cancel</Button>} />
            <Button disabled={!name.trim()} type="submit">
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
