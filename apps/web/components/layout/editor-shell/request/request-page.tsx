"use client";

import { FlaskConicalIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authHeaderName, bodyIgnored } from "@/lib/request/prepare";
import { openNewRequest, openSampleRequest } from "@/lib/request/run-request";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import type { EndpointDraft } from "@/lib/store/w/tab.store.types";
import type { Workspace } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { cn } from "@/lib/utils";
import { useEnvironmentsDialog } from "../environments";
import { AuthorizationEditor } from "./auth-editor";
import { BodyEditor } from "./body-editor";
import { KeyValueEditor } from "./key-value-editor";
import { UrlBar } from "./url-bar";

type TabValue = "params" | "headers" | "body" | "auth";

const TAB_LABELS: Record<TabValue, string> = {
  auth: "Auth",
  body: "Body",
  headers: "Headers",
  params: "Params",
};

const enabledCount = (rows: { enabled: boolean; key: string }[]) =>
  rows.filter((r) => r.enabled && r.key.trim()).length;

/** A count, or a dot for "set", shown next to each tab label. */
function tabIndicator(tab: TabValue, d: EndpointDraft): number | "dot" | null {
  switch (tab) {
    case "params":
      return enabledCount(d.params) || null;
    case "headers":
      return enabledCount(d.headers) || null;
    case "body":
      return d.body.type === "none" ? null : "dot";
    case "auth":
      return d.authorization.type === "none" ? null : "dot";
  }
}

export function RequestPane() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);
  const openEnvironments = useEnvironmentsDialog((s) => s.open);

  if (!ws) return null;

  const tabId = ws.activeTabId;
  const draft = tabId ? ws.drafts[tabId]?.draft : undefined;

  if (!tabId || !draft) return <NoRequestOpen ws={ws} />;

  const effectiveAuth =
    draft.authorization.type === "inherit"
      ? ws.authorization
      : draft.authorization;
  const authHeader = authHeaderName(effectiveAuth);
  const overriddenHeader =
    authHeader &&
    draft.headers.some(
      (h) =>
        h.enabled && h.key.trim().toLowerCase() === authHeader.toLowerCase(),
    )
      ? authHeader
      : null;
  const ignoredReason = bodyIgnored(draft)
    ? `${draft.method} requests don't send a body, so this one will be ignored.`
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <UrlBar />
      <Tabs
        className="mt-3 flex min-h-0 flex-1 flex-col gap-0"
        defaultValue="params"
      >
        <TabsList className="mx-5 h-auto w-fit gap-5 rounded-none bg-transparent p-0">
          {(Object.keys(TAB_LABELS) as TabValue[]).map((value) => {
            const indicator = tabIndicator(value, draft);
            const warn =
              (value === "body" && ignoredReason) ||
              (value === "auth" && overriddenHeader);
            return (
              <TabsTrigger
                className={cn(
                  "flex-none gap-1.5 rounded-none border-0 border-transparent border-b-2 bg-transparent px-0 pb-1 text-muted-foreground shadow-none",
                  "hover:text-foreground",
                  "data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none",
                  "dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent",
                )}
                key={value}
                value={value}
              >
                {TAB_LABELS[value]}
                {typeof indicator === "number" && (
                  <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground tabular-nums">
                    {indicator}
                  </span>
                )}
                {indicator === "dot" && (
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      warn ? "bg-amber-500" : "bg-emerald-500",
                    )}
                  />
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
        <ScrollArea className="min-h-0 flex-1 px-5">
          <TabsContent className="pt-3" value="params">
            <KeyValueEditor
              onChange={(rows) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.params = rows;
                })
              }
              rows={draft.params}
            />
          </TabsContent>
          <TabsContent className="pt-3" value="headers">
            {overriddenHeader && (
              <p className="mb-2 text-amber-700 text-xs dark:text-amber-400">
                The Auth tab replaces the{" "}
                <code className="font-mono">{overriddenHeader}</code> header
                below when sending.
              </p>
            )}
            <KeyValueEditor
              headerSuggestions
              keyPlaceholder="Header"
              onChange={(rows) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.headers = rows;
                })
              }
              rows={draft.headers}
            />
          </TabsContent>
          <TabsContent className="pt-3" value="body">
            <BodyEditor
              ignoredReason={ignoredReason}
              onChange={(value) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.body = value;
                })
              }
              value={draft.body}
            />
          </TabsContent>
          <TabsContent className="pt-3" value="auth">
            <AuthorizationEditor
              inherited={ws.authorization}
              onChange={(authorization) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.authorization = authorization;
                })
              }
              onEditInherited={() => openEnvironments({ kind: "auth" })}
              overriddenHeader={overriddenHeader}
              value={draft.authorization}
            />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  );
}

/**
 * Shown when no tab is open. A workspace with no endpoints gets onboarding
 * aimed at sending a first request within a minute.
 */
function NoRequestOpen({ ws }: { ws: Workspace }) {
  const loadDemoData = useWorkspaceStore((s) => s.loadDemoData);
  const empty = Object.values(ws.endpoints).every((e) => e.unsaved);
  // The demo replaces the workspace's contents, so only offer it when there's
  // nothing to lose.
  const canLoadDemo =
    Object.keys(ws.nodes).length === 0 &&
    Object.keys(ws.environments).length === 0;

  if (!empty) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center">
        <div className="space-y-1">
          <p className="text-sm">No request open</p>
          <p className="text-muted-foreground text-xs">
            Pick an endpoint from the sidebar, or start a new request.
          </p>
        </div>
        <Button
          onClick={() => openNewRequest(ws.id)}
          size="sm"
          variant="outline"
        >
          <PlusIcon className="size-3.5" />
          New request
          <kbd className="ml-1 text-[10px] text-muted-foreground">⌥T</kbd>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-5 text-center">
      <div className="space-y-1">
        <p className="font-medium text-sm">Send your first request</p>
        <p className="max-w-sm text-muted-foreground text-xs">
          Try the built-in sample API to see a response straight away, or start
          from scratch. You can also paste a cURL command into the URL bar of a
          new request.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => openSampleRequest(ws.id)} size="sm">
          <SparklesIcon className="size-3.5" />
          Try a sample request
        </Button>
        <Button
          onClick={() => openNewRequest(ws.id)}
          size="sm"
          variant="outline"
        >
          <PlusIcon className="size-3.5" />
          New request
          <kbd className="ml-1 text-[10px] text-muted-foreground">⌥T</kbd>
        </Button>
        {canLoadDemo && (
          <Button onClick={() => loadDemoData(ws.id)} size="sm" variant="ghost">
            <FlaskConicalIcon className="size-3.5" />
            Load demo workspace
          </Button>
        )}
      </div>
    </div>
  );
}
