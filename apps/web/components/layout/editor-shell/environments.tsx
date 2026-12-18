"use client";

import { cn } from "cn";
import { PlusIcon, SettingsIcon, Trash2Icon } from "lucide-react";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import { MAX_ENVIRONMENTS } from "@/lib/store/w/slices/environment.slice";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { AuthorizationEditor } from "./request/auth-editor";
import { KeyValueEditor } from "./request/key-value-editor";

type DialogView = { kind: "environment"; id: string | null } | { kind: "auth" };

/** Lets other parts of the editor (e.g. the Auth tab) open the dialog. */
export const useEnvironmentsDialog = create<{
  view: DialogView | null;
  open: (view?: DialogView) => void;
  close: () => void;
}>((set) => ({
  close: () => set({ view: null }),
  open: (view = { id: null, kind: "environment" }) => set({ view }),
  view: null,
}));

const NONE = "__none__";
const MANAGE = "__manage__";

/** Picks the active environment; lives in the tab bar. */
export function EnvironmentSwitcher() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const setActiveEnvironment = useWorkspaceStore((s) => s.setActiveEnvironment);
  const openDialog = useEnvironmentsDialog((s) => s.open);

  if (!ws) return null;
  const environments = Object.values(ws.environments ?? {}).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
  const current = ws.activeEnvironmentId ?? NONE;
  const label = (id: string) =>
    id === NONE ? "No environment" : (ws.environments[id]?.name ?? "");

  return (
    <Select
      onValueChange={(value) => {
        if (value === MANAGE) {
          openDialog({ id: ws.activeEnvironmentId, kind: "environment" });
          return;
        }
        setActiveEnvironment(ws.id, value === NONE ? null : String(value));
      }}
      value={current}
    >
      <SelectTrigger
        aria-label="Environment"
        className="h-7 min-w-36 border-0 bg-transparent text-xs shadow-none"
        size="sm"
      >
        <SelectValue>{(value: string) => label(value)}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem className="text-xs" value={NONE}>
          No environment
        </SelectItem>
        {environments.map((env) => (
          <SelectItem className="text-xs" key={env.id} value={env.id}>
            {env.name}
          </SelectItem>
        ))}
        {/* <SelectSeparator /> */}
        <SelectItem className="flex items-center text-xs" value={MANAGE}>
          {/* <SettingsIcon className="size-3" /> */}
          Manage environments…
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

/** Edit environments, their variables, and the workspace auth. */
export function EnvironmentsDialog() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const { view, open, close } = useEnvironmentsDialog();
  const createEnvironment = useWorkspaceStore((s) => s.createEnvironment);
  const renameEnvironment = useWorkspaceStore((s) => s.renameEnvironment);
  const deleteEnvironment = useWorkspaceStore((s) => s.deleteEnvironment);
  const setEnvironmentVariables = useWorkspaceStore(
    (s) => s.setEnvironmentVariables,
  );
  const setWorkspaceAuthorization = useWorkspaceStore(
    (s) => s.setWorkspaceAuthorization,
  );

  if (!ws) return null;

  const environments = Object.values(ws.environments ?? {}).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
  const selectedId =
    view?.kind === "environment"
      ? view.id && ws.environments[view.id]
        ? view.id
        : environments[0]?.id
      : undefined;
  const selected = selectedId ? ws.environments[selectedId] : undefined;

  const add = () => {
    const id = createEnvironment(
      ws.id,
      `Environment ${environments.length + 1}`,
    );
    if (id) open({ id, kind: "environment" });
  };

  const navItem = (active: boolean) =>
    cn(
      "flex w-full items-center rounded px-2 py-1.5 text-left text-xs",
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
    );

  return (
    <Dialog onOpenChange={(o) => !o && close()} open={view !== null}>
      <DialogContent className="max-h-[85svh] overflow-hidden sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Environments</DialogTitle>
          <DialogDescription>
            Use variables as <code className="font-mono">{"{{name}}"}</code> in
            URLs, params, headers, bodies and auth. They take their values from
            the active environment.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 grid-cols-[12rem_1fr] gap-4">
          <nav aria-label="Environments" className="space-y-1">
            {environments.map((env) => (
              <button
                aria-current={env.id === selectedId ? "true" : undefined}
                className={navItem(env.id === selectedId)}
                key={env.id}
                onClick={() => open({ id: env.id, kind: "environment" })}
                type="button"
              >
                <span className="truncate">{env.name}</span>
                {env.id === ws.activeEnvironmentId && (
                  <span className="ml-auto text-[10px] text-emerald-600 dark:text-emerald-400">
                    active
                  </span>
                )}
              </button>
            ))}
            <button
              className={cn(navItem(false), "gap-1.5 border border-dashed")}
              disabled={environments.length >= MAX_ENVIRONMENTS}
              onClick={add}
              type="button"
            >
              <PlusIcon className="size-3" />
              New environment
            </button>
            <div className="my-2 border-t" />
            <button
              className={navItem(view?.kind === "auth")}
              onClick={() => open({ kind: "auth" })}
              type="button"
            >
              Workspace auth
            </button>
          </nav>

          <div className="min-h-0 overflow-auto pr-1">
            {view?.kind === "auth" ? (
              <div className="space-y-2">
                <p className="text-muted-foreground text-xs">
                  Requests whose auth is set to{" "}
                  <span className="font-medium">Inherit</span> use this.
                </p>
                <AuthorizationEditor
                  allowInherit={false}
                  onChange={(a) => setWorkspaceAuthorization(ws.id, a)}
                  value={ws.authorization}
                />
              </div>
            ) : selected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="Environment name"
                    className="h-8 max-w-64 text-sm"
                    onChange={(e) =>
                      renameEnvironment(ws.id, selected.id, e.target.value)
                    }
                    value={selected.name}
                  />
                  <Button
                    className="ml-auto text-destructive"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Delete environment "${selected.name}" and its variables?`,
                        )
                      ) {
                        deleteEnvironment(ws.id, selected.id);
                      }
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    <Trash2Icon className="size-3.5" />
                    Delete
                  </Button>
                </div>
                <KeyValueEditor
                  keyPlaceholder="Variable"
                  onChange={(rows) =>
                    setEnvironmentVariables(ws.id, selected.id, rows)
                  }
                  rows={selected.variables}
                  valuePlaceholder="Value"
                  variables={false}
                />
              </div>
            ) : (
              <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-muted-foreground text-xs">
                No environments yet.
                <Button onClick={add} size="sm" variant="outline">
                  <PlusIcon className="size-3.5" />
                  Create one
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
