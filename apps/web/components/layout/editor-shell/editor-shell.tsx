"use client";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Toaster } from "@/components/ui/sonner";
import {
  savePanelLayout,
  useUiPrefs,
  useUiPrefsHydrated,
} from "@/lib/store/ui-prefs";
import { ConfirmHost } from "./confirm-host";
import EndpointBar from "./endpoint-bar";
import { EnvironmentsDialog } from "./environments";
import { RequestPane } from "./request/request-page";
import ResponsePane from "./response/response-pane";
import { useEditorShortcuts } from "./use-editor-shortcuts";

/** Fills its parent: the page decides how tall the editor is. */
export default function EditorShell() {
  useEditorShortcuts();
  const hydrated = useUiPrefsHydrated();
  const layout = useUiPrefs((s) => s.responseLayout);
  const savedSizes = useUiPrefs((s) => s.panelLayouts[layout]);
  const side = layout === "side";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EndpointBar />
      <ResizablePanelGroup
        className="min-h-0 flex-1"
        // Remount when the orientation changes, and once saved sizes load,
        // so each gets its own sizes (defaultLayout is only read on mount).
        defaultLayout={hydrated ? savedSizes : undefined}
        key={`${layout}:${hydrated}`}
        onLayoutChanged={(sizes, meta) => {
          if (meta.isUserInteraction) {
            savePanelLayout(layout, meta.requestedLayout ?? sizes);
          }
        }}
        orientation={side ? "horizontal" : "vertical"}
      >
        {/* react-resizable-panels v4: numbers are pixels, so use "%" strings. */}
        <ResizablePanel
          defaultSize={side ? "50%" : "55%"}
          id="request"
          minSize="25%"
        >
          <RequestPane />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel
          defaultSize={side ? "50%" : "45%"}
          id="response"
          minSize="15%"
        >
          <ResponsePane />
        </ResizablePanel>
      </ResizablePanelGroup>
      <EnvironmentsDialog />
      <ConfirmHost />
      <Toaster position="bottom-right" />
    </div>
  );
}
