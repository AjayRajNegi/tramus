"use client";

import { cn } from "cn";
import { AlertTriangleIcon, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { looksLikeCurl, parseCurl } from "@/lib/request/curl";
import { METHOD_STYLES } from "@/lib/request/methods";
import { abortTab, saveTab, sendTab } from "@/lib/request/run-request";
import { unresolvedVariables, variableContext } from "@/lib/request/variables";
import { paramsFromUrl } from "@/lib/store/w/helpers";
import {
  selectActiveWorkspace,
  selectIsDirty,
  selectIsSending,
} from "@/lib/store/w/selectors";
import { HTTP_METHODS, type HttpMethod } from "@/lib/store/w/tab.store.types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { useEnvironmentsDialog } from "../environments";
import { CodeSnippetDialog } from "./code-snippet-dialog";
import { VariableInput } from "./variable-input";

const NO_TAB = "";

export function UrlBar() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const tabId = ws?.activeTabId ?? null;
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);
  // In-flight state lives in the store, per tab.
  const isSending = useWorkspaceStore(selectIsSending(tabId ?? NO_TAB));
  const isDirty = useWorkspaceStore((s) =>
    ws && tabId ? selectIsDirty(ws.id, tabId)(s) : false,
  );
  const openEnvironments = useEnvironmentsDialog((s) => s.open);

  if (!ws) return null;

  const workspaceId = ws.id;
  const entry = tabId ? ws.drafts[tabId] : undefined;
  const draft = entry?.draft;
  const tab = ws.tabs.find((t) => t.id === tabId);
  // A "+" draft can be saved even before it's edited.
  const unsaved = tab
    ? (ws.endpoints[tab.endpointId]?.unsaved ?? false)
    : false;

  const method = draft?.method ?? "GET";
  const path = draft?.url ?? "";
  const startError = entry?.status === "error" ? entry.error : undefined;
  const missing = draft ? unresolvedVariables(draft, variableContext(ws)) : [];
  const activeEnv = ws.activeEnvironmentId
    ? ws.environments[ws.activeEnvironmentId]
    : undefined;

  const setPath = (p: string) => {
    if (!tabId) return;
    updateDraft(workspaceId, tabId, (d) => {
      d.url = p;
      d.params = paramsFromUrl(p, d.params);
    });
  };

  const setMethod = (m: HttpMethod) => {
    if (!tabId) return;
    updateDraft(workspaceId, tabId, (d) => {
      d.method = m;
    });
  };

  /** Pasting a `curl …` command fills in the whole request. */
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!tabId || !looksLikeCurl(text)) return;
    e.preventDefault();
    const parsed = parseCurl(text);
    if (!parsed) {
      toast.error("Couldn't read that cURL command", {
        description: "It needs at least a URL.",
      });
      return;
    }
    updateDraft(workspaceId, tabId, (d) => {
      Object.assign(d, parsed);
    });
    toast.success("Imported from cURL");
  };

  const send = () => {
    if (tabId) void sendTab(workspaceId, tabId);
  };

  return (
    <div className="p-5 pb-0">
      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-md border-0">
          <Select
            disabled={!tabId}
            onValueChange={(value) => setMethod(value as HttpMethod)}
            value={method}
          >
            <SelectTrigger
              aria-label="Method"
              className={cn(
                "w-30 shrink-0 border-0 font-mono font-semibold text-xs shadow-none focus:ring-0",
                METHOD_STYLES[method],
              )}
            >
              <SelectValue className="text-[10px]" />
            </SelectTrigger>

            <SelectContent className="max-w-30">
              {HTTP_METHODS.map((m) => (
                <SelectItem className={cn(METHOD_STYLES[m])} key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <VariableInput
            aria-label="Request URL"
            className="min-w-0 border-0 font-mono text-[12px] shadow-none focus-visible:ring-0 md:text-[12px]"
            disabled={!tabId}
            onChange={setPath}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) send();
            }}
            onPaste={onPaste}
            placeholder="https://api.example.com/users, or paste a cURL command"
            spellCheck={false}
            value={path}
          />
        </div>

        <ButtonGroup>
          {isSending ? (
            <Button
              aria-label="Cancel request"
              className="border-destructive py-4 text-destructive hover:border-destructive"
              onClick={() => tabId && abortTab(tabId)}
              size="icon"
              variant="outline"
            >
              <X className="size-4" />
            </Button>
          ) : (
            <Button
              className="border-primary py-4 hover:border-muted-foreground"
              disabled={!tabId || !path.trim()}
              onClick={send}
              title="Send (⌘↵)"
              variant="outline"
            >
              Send
            </Button>
          )}
          <Button
            className="py-4"
            disabled={!tabId || !(isDirty || unsaved) || !path.trim()}
            onClick={() => tabId && saveTab(workspaceId, tabId)}
            title={unsaved ? "Save to the endpoint list (⌘S)" : "Save (⌘S)"}
            variant="outline"
          >
            Save
          </Button>
          {draft && <CodeSnippetDialog draft={draft} workspace={ws} />}
        </ButtonGroup>
      </div>

      {startError && (
        <p className="mt-2 text-destructive text-xs" role="alert">
          {startError}
        </p>
      )}

      {missing.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1 text-amber-700 text-xs dark:text-amber-400">
          <AlertTriangleIcon className="size-3.5 shrink-0" />
          {activeEnv ? (
            <>Not defined in “{activeEnv.name}”:</>
          ) : (
            <>No environment selected, so these aren't filled in:</>
          )}
          {missing.map((name) => (
            <code className="rounded bg-amber-500/10 px-1 font-mono" key={name}>
              {`{{${name}}}`}
            </code>
          ))}
          <button
            className="underline underline-offset-2 hover:text-foreground"
            onClick={() =>
              openEnvironments({
                id: ws.activeEnvironmentId,
                kind: "environment",
              })
            }
            type="button"
          >
            Manage environments
          </button>
        </p>
      )}
    </div>
  );
}
