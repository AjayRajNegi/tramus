"use client";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import EndpointBar from "./endpoint-bar";
import { RequestPane } from "./request/request-page";
import ResponsePane from "./response/response-pane";

export default function EditorShell() {
  return (
    <div className="h-[calc(100svh-90px)]">
      <ResizablePanelGroup className="min-h-0 flex-1" orientation="vertical">
        <ResizablePanel defaultSize="55%" minSize="25%">
          <EndpointBar />
          <RequestPane />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="45%" minSize="15%">
          <ResponsePane />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
