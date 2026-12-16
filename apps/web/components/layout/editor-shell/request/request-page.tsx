"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { cn } from "@/lib/utils";
import { AuthorizationEditor } from "./auth-editor";
import { BodyEditor } from "./body-editor";
import { KeyValueEditor } from "./key-value-editor";
import { UrlBar } from "./url-bar";

export function RequestPane() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);

  if (!ws) return null;

  const tabId = ws.activeTabId;
  const draft = tabId ? ws.drafts[tabId]?.draft : undefined;

  if (!tabId || !draft) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 p-5 text-center">
        <p className="text-sm">No request open</p>
        <p className="text-muted-foreground text-xs">
          Pick an endpoint from the sidebar, or press + to start a new one.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <UrlBar />
      <Tabs
        className="mt-3 flex min-h-0 flex-1 flex-col gap-0"
        defaultValue="params"
      >
        <TabsList className="mx-5 h-auto w-fit gap-5 rounded-none bg-transparent p-0">
          {["params", "headers", "body", "auth"].map((value) => (
            <TabsTrigger
              className={cn(
                "flex-none rounded-none border-0 border-transparent border-b-2 bg-transparent px-0 pb-1 text-muted-foreground shadow-none",
                "hover:text-foreground",
                "data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none",
                "dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent",
              )}
              key={value}
              value={value}
            >
              {value === "auth"
                ? "Auth"
                : value[0].toUpperCase() + value.slice(1)}
            </TabsTrigger>
          ))}
        </TabsList>
        <ScrollArea className="min-h-0 flex-1 px-5">
          <TabsContent value="params">
            <KeyValueEditor
              onChange={(rows) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.params = rows;
                })
              }
              rows={draft.params}
            />
          </TabsContent>
          <TabsContent value="headers">
            <KeyValueEditor
              onChange={(rows) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.headers = rows;
                })
              }
              rows={draft.headers}
            />
          </TabsContent>
          <TabsContent value="body">
            <BodyEditor
              onChange={(value) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.body = value;
                })
              }
              value={draft.body}
            />
          </TabsContent>
          <TabsContent value="auth">
            <AuthorizationEditor
              onChange={(authorization) =>
                updateDraft(ws.id, tabId, (d) => {
                  d.authorization = authorization;
                })
              }
              value={draft.authorization}
            />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  );
}
