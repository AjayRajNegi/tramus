import { cn } from "cn";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";

export default function EndpointBar() {
  const ws = useWorkspaceStore(selectActiveWorkspace);

  const openTab = useWorkspaceStore((s) => s.openTab);
  const closeTab = useWorkspaceStore((s) => s.closeTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const createEndpoint = useWorkspaceStore((s) => s.createEndpoint);

  if (!ws) return null;

  const addDraftTab = () => {
    const endpointId = createEndpoint(ws.id, {
      definition: {
        authorization: {
          password: "",
          token: "",
          type: "none",
          username: "",
        },
        body: {
          file: null,
          form: [],
          formData: [],
          json: "",
          raw: "",
          type: "none",
        },
        headers: [],
        method: "GET",
        params: [],
        path: "http://localhost:3000",
        url: "http://localhost:3000",
      },
    });
    openTab(ws.id, {
      endpointId,
      scenarioId: ws.activeScenarioId,
    });
  };

  return (
    <ScrollArea className="bg-muted">
      <div className="flex items-center bg-muted">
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
          variant="ghost"
        >
          <PlusIcon className="size-4" />
        </Button>
      </div>
    </ScrollArea>
  );
}
