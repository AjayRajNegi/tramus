"use client";

import {
  CheckIcon,
  Columns2Icon,
  CopyIcon,
  DownloadIcon,
  Rows2Icon,
} from "lucide-react";
import * as React from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatBytes } from "@/lib/request/files";
import { abortTab, sendTab } from "@/lib/request/run-request";
import { useUiPrefs } from "@/lib/store/ui-prefs";
import {
  getStatusCategory,
  type HttpResponse,
  type StatusCategory,
} from "@/lib/store/w/response.store.types";
import {
  selectActiveWorkspace,
  selectResponseState,
} from "@/lib/store/w/selectors";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { cn } from "@/lib/utils";
import { bodyTexts, ResponseBodyView } from "./response-body";
import {
  ResponseError,
  ResponseIdle,
  ResponseLoading,
} from "./response-states";
import { ResponseCookiesTable, ResponseHeadersTable } from "./response-tables";
import { formatMs, TimingBreakdown } from "./response-timing";

const STATUS_STYLES: Record<StatusCategory, string> = {
  client_error: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  informational: "bg-muted text-muted-foreground",
  redirect: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  server_error: "bg-red-500/10 text-red-700 dark:text-red-400",
  success: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
};

const EXTENSIONS: Record<string, string> = {
  "application/javascript": "js",
  "application/json": "json",
  "application/pdf": "pdf",
  "application/xml": "xml",
  "text/css": "css",
  "text/csv": "csv",
  "text/html": "html",
  "text/plain": "txt",
  "text/xml": "xml",
};

export function responseFilename(r: HttpResponse): string {
  const mime = (r.body.mimeType ?? "").split(";")[0].trim().toLowerCase();
  const ext =
    EXTENSIONS[mime] ??
    (mime.endsWith("+json") ? "json" : mime.split("/")[1]) ??
    "bin";
  let last = "";
  try {
    last = decodeURIComponent(new URL(r.url).pathname.split("/").pop() ?? "");
  } catch {
    // keep the default
  }
  const base = last.replace(/[^\w.-]+/g, "_") || "response";
  return base.includes(".") ? base : `${base}.${ext || "bin"}`;
}

function saveResponse(r: HttpResponse, text: string | null) {
  const filename = responseFilename(r);
  let href: string;
  let revoke = false;
  if ("objectUrl" in r.body) {
    href = r.body.objectUrl;
  } else {
    href = URL.createObjectURL(
      new Blob([text ?? ""], { type: r.body.mimeType ?? "text/plain" }),
    );
    revoke = true;
  }
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(href), 0);
}

const tabTrigger = cn(
  "flex-none gap-1.5 rounded-none border-0 border-transparent border-b-2 bg-transparent px-0 pb-1 text-muted-foreground shadow-none",
  "hover:text-foreground",
  "data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none",
  "dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent",
);

const Count = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground tabular-nums">
      {n}
    </span>
  ) : null;

const iconButton =
  "inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40";

function LayoutToggle() {
  const layout = useUiPrefs((s) => s.responseLayout);
  const set = useUiPrefs((s) => s.set);
  const side = layout === "side";
  return (
    <button
      aria-label={side ? "Show response below" : "Show response beside"}
      className={iconButton}
      onClick={() => set({ responseLayout: side ? "stacked" : "side" })}
      title={
        side ? "Response below the request" : "Response beside the request"
      }
      type="button"
    >
      {side ? (
        <Rows2Icon className="size-4" />
      ) : (
        <Columns2Icon className="size-4" />
      )}
    </button>
  );
}

function ResponseView({ response }: { response: HttpResponse }) {
  const view = useUiPrefs((s) => s.responseBodyView);
  const [copied, setCopied] = React.useState(false);
  const texts = React.useMemo(() => bodyTexts(response.body), [response.body]);
  const shownText = texts
    ? view === "pretty"
      ? texts.pretty
      : texts.raw
    : null;
  const { status, statusText, timing, size } = response;

  const copy = async () => {
    if (shownText === null) return;
    await navigator.clipboard.writeText(shownText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Tabs className="flex h-full min-h-0 flex-col gap-0" defaultValue="body">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-3">
        <TabsList className="h-auto w-fit gap-5 rounded-none bg-transparent p-0">
          <TabsTrigger className={tabTrigger} value="body">
            Body
          </TabsTrigger>
          <TabsTrigger className={tabTrigger} value="headers">
            Headers <Count n={response.headers.length} />
          </TabsTrigger>
          <TabsTrigger className={tabTrigger} value="cookies">
            Cookies <Count n={response.cookies.length} />
          </TabsTrigger>
          <TabsTrigger className={tabTrigger} value="timing">
            Timing
          </TabsTrigger>
        </TabsList>

        <div className="ml-auto flex items-center gap-3 text-xs">
          <span
            className={cn(
              "rounded px-1.5 py-0.5 font-mono font-semibold",
              STATUS_STYLES[getStatusCategory(status)],
            )}
          >
            {status} {statusText}
          </span>
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="cursor-default text-muted-foreground tabular-nums underline decoration-dotted underline-offset-2" />
              }
            >
              {formatMs(timing.total)}
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <TimingBreakdown
                compact
                timing={timing}
                transport={response.transport}
              />
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="cursor-default text-muted-foreground tabular-nums underline decoration-dotted underline-offset-2" />
              }
            >
              {formatBytes(size.total)}
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Headers {formatBytes(size.headers)} · Body{" "}
              {formatBytes(size.body)}
            </TooltipContent>
          </Tooltip>
          {response.transport && (
            <span
              className="text-muted-foreground"
              title={
                response.transport === "extension"
                  ? "Sent through the Tramus Interceptor extension"
                  : "Sent directly from this page (subject to CORS)"
              }
            >
              {response.transport === "extension" ? "via extension" : "direct"}
            </span>
          )}
          <span className="flex items-center">
            <button
              aria-label="Copy body"
              className={iconButton}
              disabled={shownText === null}
              onClick={copy}
              title="Copy body"
              type="button"
            >
              {copied ? (
                <CheckIcon className="size-4" />
              ) : (
                <CopyIcon className="size-4" />
              )}
            </button>
            <button
              aria-label="Save body to a file"
              className={iconButton}
              disabled={response.body.kind === "empty"}
              onClick={() => saveResponse(response, shownText)}
              title="Save to file"
              type="button"
            >
              <DownloadIcon className="size-4" />
            </button>
            <LayoutToggle />
          </span>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-5">
        <TabsContent className="py-3" value="body">
          <ResponseBodyView
            body={response.body}
            filename={responseFilename(response)}
            onDownload={() => saveResponse(response, shownText)}
          />
        </TabsContent>
        <TabsContent className="py-3" value="headers">
          <ResponseHeadersTable headers={response.headers} />
        </TabsContent>
        <TabsContent className="py-3" value="cookies">
          <ResponseCookiesTable
            cookies={response.cookies}
            transport={response.transport}
          />
        </TabsContent>
        <TabsContent className="py-3" value="timing">
          <TimingBreakdown timing={timing} transport={response.transport} />
          {response.redirected && (
            <p className="mt-3 text-muted-foreground text-xs">
              Redirected to <span className="font-mono">{response.url}</span>
            </p>
          )}
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

export default function ResponsePane() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const tabId = ws?.activeTabId ?? null;
  const response = useWorkspaceStore((s) =>
    tabId ? selectResponseState(tabId)(s) : undefined,
  );

  if (!ws) return null;

  const retry = () => {
    if (tabId) void sendTab(ws.id, tabId);
  };

  switch (response?.phase) {
    case "success":
      return <ResponseView response={response.response} />;
    case "loading":
      return (
        <ResponseLoading
          onCancel={() => tabId && abortTab(tabId)}
          startedAt={response.startedAt}
        />
      );
    case "error":
      return (
        <div className="relative h-full">
          <div className="absolute top-2 right-3">
            <LayoutToggle />
          </div>
          <ResponseError failure={response.failure} onRetry={retry} />
        </div>
      );
    default:
      return (
        <div className="relative h-full">
          <div className="absolute top-2 right-3">
            <LayoutToggle />
          </div>
          <ResponseIdle />
        </div>
      );
  }
}
