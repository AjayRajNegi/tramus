"use client";

import type { TramusRequest, TramusResult } from "@tramus/protocol";
import { cn } from "cn";
import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { httpResponseBuilder } from "@/lib/helper/http-response-builder";
import { sendRequest, toTramusRequest } from "@/lib/request/send-request";
import { paramsFromUrl } from "@/lib/store/w/helpers";
import type { RequestErrorCode } from "@/lib/store/w/response.store.types";
import {
  selectActiveWorkspace,
  selectIsDirty,
  selectIsSending,
} from "@/lib/store/w/selectors";
import type { RequestHandle } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";

const METHOD_STYLES: Record<string, string> = {
  DELETE: "bg-red-500/10 text-red-600 dark:text-red-400",
  GET: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  PATCH: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  POST: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  PUT: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
};
const METHODS = ["GET", "POST", "PATCH", "DELETE", "PUT"] as const;

type Method = (typeof METHODS)[number];

function mapErrorCode(code: string): RequestErrorCode {
  switch (code) {
    case "INVALID_REQUEST":
      return "invalid_url";
    case "NETWORK":
      return "network";
    case "TIMEOUT":
      return "timeout";
    case "ABORTED":
      return "aborted";
    default:
      return "unknown";
  }
}

const NO_TAB = "";

export function UrlBar() {
  const ws = useWorkspaceStore(selectActiveWorkspace);
  const tabId = ws?.activeTabId ?? null;
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);
  const beginRequest = useWorkspaceStore((s) => s.beginRequest);
  const completeRequest = useWorkspaceStore((s) => s.completeRequest);
  const failRequest = useWorkspaceStore((s) => s.failRequest);
  const abortRequest = useWorkspaceStore((s) => s.abortRequest);
  const markSaved = useWorkspaceStore((s) => s.markSaved);
  // In-flight state lives in the store, per tab, so switching tabs never
  // shows another tab's Cancel button.
  const isSending = useWorkspaceStore(selectIsSending(tabId ?? NO_TAB));
  const isDirty = useWorkspaceStore((s) =>
    ws && tabId ? selectIsDirty(ws.id, tabId)(s) : false,
  );
  const [startError, setStartError] = useState<string | null>(null);

  if (!ws) return null;

  const workspaceId = ws.id;
  const draft = tabId ? ws.drafts[tabId]?.draft : undefined;

  const method = draft?.method ?? "GET";
  const path = draft?.url ?? "";

  const setPath = (p: string) => {
    if (!tabId) return;
    setStartError(null);
    updateDraft(workspaceId, tabId, (d) => {
      d.url = p;
      d.params = paramsFromUrl(p, d.params);
    });
  };

  const setMethod = (m: Method) => {
    if (!tabId) return;
    updateDraft(workspaceId, tabId, (d) => {
      d.method = m;
    });
  };

  async function send() {
    if (!path.trim() || !tabId || isSending) return;

    const currentDraft = ws.drafts[tabId]?.draft;
    if (!currentDraft) return;

    setStartError(null);
    const startedAt = Date.now();

    let handle: RequestHandle;
    try {
      handle = beginRequest(workspaceId, tabId);
    } catch (e) {
      // No request was registered, so the store has nowhere to put this
      // error: show it next to the URL bar instead.
      setStartError(e instanceof Error ? e.message : "Failed to start request");
      return;
    }

    const fail = (code: RequestErrorCode, message: string) => {
      const now = Date.now();
      failRequest(tabId, {
        code,
        duration: now - startedAt,
        id: handle.requestId,
        message,
        occurredAt: now,
      });
    };

    let request: TramusRequest;
    try {
      request = { ...toTramusRequest(currentDraft), id: handle.requestId };
    } catch {
      fail("invalid_url", "Invalid URL");
      return;
    }

    let result: TramusResult & { requestId: string };
    try {
      result = await sendRequest(request, { signal: handle.signal });
    } catch (e) {
      fail("unknown", e instanceof Error ? e.message : "Request failed");
      return;
    }

    if (!result.ok) {
      fail(mapErrorCode(result.error.code), result.error.message);
      return;
    }

    try {
      completeRequest(
        tabId,
        httpResponseBuilder(
          handle.requestId,
          request,
          result.response,
          startedAt,
          Date.now(),
        ),
      );
    } catch (e) {
      fail(
        "unknown",
        e instanceof Error ? e.message : "Failed to process response",
      );
    }
  }

  function abort() {
    // Aborts the request's AbortSignal, which cancels it on whichever
    // transport (extension or direct fetch) is carrying it.
    if (tabId) abortRequest(tabId);
  }

  function save() {
    if (!tabId || !path.trim()) return;
    markSaved(workspaceId, tabId);
  }

  return (
    <div className="p-5 pb-0">
      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-md border-0 focus-within:ring-0 focus-within:ring-ring">
          <Select
            disabled={!tabId}
            onValueChange={(value) => setMethod(value as Method)}
            value={method}
          >
            <SelectTrigger
              className={cn(
                "w-30 shrink-0 border-0 font-mono font-semibold text-xs shadow-none focus:ring-0",
                METHOD_STYLES[method],
              )}
            >
              <SelectValue className="text-[10px]" />
            </SelectTrigger>

            <SelectContent className="max-w-30">
              {METHODS.map((m) => (
                <SelectItem className={cn(METHOD_STYLES[m])} key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* <Separator orientation="vertical" */}
          <Input
            className="min-w-0 border-0 font-mono shadow-none focus-visible:ring-0"
            disabled={!tabId}
            onChange={(e) => setPath(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                send();
              }
            }}
            placeholder="https://api.example.com/users"
            style={{ fontSize: "12px" }}
            value={path}
          />
        </div>

        <ButtonGroup>
          {isSending ? (
            <Button
              aria-label="Cancel request"
              className="border-destructive py-4 text-destructive hover:border-destructive"
              onClick={abort}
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
              variant="outline"
            >
              Send
            </Button>
          )}
          <Button
            className="py-4"
            disabled={!tabId || !isDirty || !path.trim()}
            onClick={save}
            variant="outline"
          >
            Save
          </Button>
        </ButtonGroup>
      </div>
      {startError && (
        <p className="mt-2 text-destructive text-xs" role="alert">
          {startError}
        </p>
      )}
    </div>
  );
}
