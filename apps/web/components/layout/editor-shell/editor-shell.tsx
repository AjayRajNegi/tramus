"use client";

import { useEffect } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Toaster } from "@/components/ui/sonner";
import { hydrateUiPrefs, useUiPrefs } from "@/lib/store/ui-prefs";
import EndpointBar from "./endpoint-bar";
import { EnvironmentsDialog } from "./environments";
import { RequestPane } from "./request/request-page";
import ResponsePane from "./response/response-pane";
import { useEditorShortcuts } from "./use-editor-shortcuts";

export default function EditorShell() {
  useEditorShortcuts();
  const layout = useUiPrefs((s) => s.responseLayout);
  useEffect(hydrateUiPrefs, []);
  const side = layout === "side";

  return (
    <div className="flex h-[calc(100svh-90px)] flex-col">
      <EndpointBar />
      <ResizablePanelGroup
        className="min-h-0 flex-1"
        // Remount on layout change so each orientation gets fresh sizes.
        key={layout}
        orientation={side ? "horizontal" : "vertical"}
      >
        {/* react-resizable-panels v4: numbers are pixels, so use "%" strings. */}
        <ResizablePanel defaultSize={side ? "50%" : "55%"} minSize="25%">
          <RequestPane />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={side ? "50%" : "45%"} minSize="15%">
          <ResponsePane />
        </ResizablePanel>
      </ResizablePanelGroup>
      <EnvironmentsDialog />
      <Toaster position="bottom-right" />
    </div>
  );
}
