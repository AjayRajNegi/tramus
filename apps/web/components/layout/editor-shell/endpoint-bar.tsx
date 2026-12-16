import { cn } from "cn";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { openNewRequest } from "@/lib/request/run-request";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { EnvironmentSwitcher } from "./environments";

export default function EndpointBar() {
  const ws = useWorkspaceStore(selectActiveWorkspace);

  const closeTab = useWorkspaceStore((s) => s.closeTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);

  if (!ws) return null;

  const addDraftTab = () => openNewRequest(ws.id);

  return (
    <div className="flex items-center bg-muted">
      <ScrollArea className="min-w-0 flex-1">
        <div className="flex items-center">
          {ws.tabs.map((tab) => {
            const isActive = tab.id === ws.activeTabId;
            const endpoint = ws.endpoints[tab.endpointId];

            const name = endpoint?.name ?? "Untitled";

            return (
              <div
                className={cn(
                  "group flex items-center",
                  isActive
                    ? "bg-background text-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-background/60 hover:text-foreground",
                )}
                key={tab.id}
              >
                <button
                  aria-current={isActive ? "page" : undefined}
                  className="py-2 pr-2 pl-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onAuxClick={(e) => {
                    if (e.button === 1) closeTab(ws.id, tab.id);
                  }}
                  onClick={() => setActiveTab(ws.id, tab.id)}
                  type="button"
                >
                  {name}
                </button>
                <button
                  aria-label={`Close ${name}`}
                  className={cn(
                    "mr-2 rounded-sm text-muted-foreground transition-colors",
                    "hover:bg-accent hover:text-accent-foreground",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "opacity-100"
                      : "opacity-0 focus-visible:opacity-100 group-hover:opacity-100",
                  )}
                  onClick={() => closeTab(ws.id, tab.id)}
                  title="Close (⌥W)"
                  type="button"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            );
          })}
          <Button
            aria-label="New request"
            className="text-muted-foreground hover:text-foreground"
            onClick={addDraftTab}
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
