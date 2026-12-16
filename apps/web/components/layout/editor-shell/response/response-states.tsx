"use client";

import {
  AlertCircleIcon,
  Loader2Icon,
  PuzzleIcon,
  RotateCwIcon,
  XIcon,
} from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { explainFailure } from "@/lib/request/errors";
import type { RequestFailure } from "@/lib/store/w/response.store.types";
import { formatMs } from "./response-timing";

export function ResponseLoading({
  startedAt,
  onCancel,
}: {
  startedAt: number;
  onCancel: () => void;
}) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      aria-live="polite"
      className="flex h-full flex-col items-center justify-center gap-3 p-5"
    >
      <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      <p className="text-sm">
        Sending…{" "}
        <span className="text-muted-foreground tabular-nums">
          {formatMs(Math.max(0, now - startedAt))}
        </span>
      </p>
      <Button onClick={onCancel} size="sm" variant="outline">
        <XIcon className="size-3.5" />
        Cancel
      </Button>
    </div>
  );
}

export function ResponseError({
  failure,
  onRetry,
}: {
  failure: RequestFailure;
  onRetry: () => void;
}) {
  const { title, hint, suggestExtension } = explainFailure(failure);
  const cancelled = failure.code === "aborted";

  return (
    <div className="flex h-full flex-col items-center justify-center p-5">
      <div className="max-w-lg space-y-3 text-center">
        {!cancelled && (
          <AlertCircleIcon className="mx-auto size-6 text-destructive" />
        )}
        <div>
          <p className="font-medium text-sm">{title}</p>
          {hint && <p className="mt-1 text-muted-foreground text-xs">{hint}</p>}
        </div>
        {suggestExtension && (
          <p className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1.5 text-xs">
            <PuzzleIcon className="size-3.5" />
            Tramus Interceptor extension: Chrome, Edge and Firefox
          </p>
        )}
        <details className="text-left text-muted-foreground text-xs">
          <summary className="cursor-pointer text-center">Details</summary>
          <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-x-2 gap-y-1 rounded-md bg-muted p-2 font-mono">
            <dt>Error</dt>
            <dd className="break-words">{failure.message}</dd>
            <dt>Code</dt>
            <dd>{failure.code}</dd>
            {failure.url && (
              <>
                <dt>URL</dt>
                <dd className="break-all">{failure.url}</dd>
              </>
            )}
            {failure.transport && (
              <>
                <dt>Sent</dt>
                <dd>
                  {failure.transport === "extension"
                    ? "via extension"
                    : "directly from the browser"}
                </dd>
              </>
            )}
            <dt>After</dt>
            <dd>{formatMs(failure.duration)}</dd>
          </dl>
        </details>
        <Button onClick={onRetry} size="sm" variant="outline">
          <RotateCwIcon className="size-3.5" />
          {cancelled ? "Send again" : "Retry"}
        </Button>
      </div>
    </div>
  );
}

export function ResponseIdle() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-5 text-center">
      <p className="text-sm">No response yet</p>
      <p className="text-muted-foreground text-xs">
        Press Send (⌘↵) to see the response here.
      </p>
    </div>
  );
}
