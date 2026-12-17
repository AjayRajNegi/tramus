"use client";

import { html } from "@codemirror/lang-html";
import { json } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { openSearchPanel } from "@codemirror/search";
import { EditorView } from "@codemirror/view";
import { formatLimit, MAX_RESPONSE_BYTES } from "@tramus/protocol";
import CodeMirror from "@uiw/react-codemirror";
import { AlertTriangle, Download, File } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { themeExtensions } from "@/lib/editor/codemirror";
import { formatBytes } from "@/lib/request/files";
import { useUiPrefs } from "@/lib/store/ui-prefs";
import type { ResponseBody as Body } from "@/lib/store/w/response.store.types";
import { cn } from "@/lib/utils";

export function bodyTexts(body: Body): { pretty: string; raw: string } | null {
  if (!("text" in body)) return null;
  if (body.kind === "json" && !body.parseError && !body.truncated) {
    try {
      return {
        pretty: JSON.stringify(JSON.parse(body.text), null, 2),
        raw: body.text,
      };
    } catch {
      // fall through
    }
  }
  return { pretty: body.text, raw: body.text };
}

const languageFor = (kind: Body["kind"]) =>
  kind === "json"
    ? [json()]
    : kind === "xml"
      ? [xml()]
      : kind === "html"
        ? [html()]
        : [];

const toggle = (active: boolean) =>
  cn(
    "rounded px-2 py-0.5 text-xs",
    active
      ? "bg-muted text-foreground"
      : "text-muted-foreground hover:text-foreground",
  );

export function ResponseBodyView({
  body,
  filename,
  onDownload,
}: {
  body: Body;
  filename: string;
  onDownload: () => void;
}) {
  const view = useUiPrefs((s) => s.responseBodyView);
  const wrap = useUiPrefs((s) => s.responseWrap);
  const setPrefs = useUiPrefs((s) => s.set);
  const editorRef = React.useRef<EditorView | null>(null);

  const texts = React.useMemo(() => bodyTexts(body), [body]);
  const pretty = view === "pretty";

  const extensions = React.useMemo(
    () => [
      ...themeExtensions,
      ...(wrap ? [EditorView.lineWrapping] : []),
      ...(pretty ? languageFor(body.kind) : []),
    ],
    [wrap, pretty, body.kind],
  );

  const truncation = body.truncated && (
    <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-3 py-1.5 text-amber-700 text-xs dark:text-amber-400">
      <AlertTriangle className="size-3.5 shrink-0" />
      Showing the first {formatLimit(MAX_RESPONSE_BYTES)}; the rest of the
      response was cut off.
    </div>
  );

  if (body.kind === "empty") {
    return (
      <div className="py-10 text-center text-muted-foreground text-xs">
        The response has no body.
      </div>
    );
  }

  if (body.kind === "image" && "objectUrl" in body) {
    return (
      <div className="space-y-2">
        {truncation}
        <img
          alt={`Response: ${filename}`}
          className="max-h-[480px] max-w-full rounded border border-border"
          src={body.objectUrl}
          style={{
            background:
              "repeating-conic-gradient(#8881 0% 25%, transparent 0% 50%) 0 0 / 16px 16px",
          }}
        />
        <p className="text-muted-foreground text-xs">
          {body.mimeType} · {formatBytes(body.size)}
        </p>
      </div>
    );
  }

  if ((body.kind === "pdf" || body.kind === "binary") && "objectUrl" in body) {
    return (
      <div className="space-y-2">
        {truncation}
        <div className="flex items-center gap-3 rounded border p-3">
          <File className="size-6 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-mono text-sm">{filename}</div>
            <div className="text-muted-foreground text-xs">
              {body.kind === "pdf" ? "PDF" : "Binary"} (
              {body.mimeType || "unknown"}) · {formatBytes(body.size)}
            </div>
          </div>
          <Button onClick={onDownload} size="sm" variant="outline">
            <Download className="size-4" />
            Download
          </Button>
        </div>
      </div>
    );
  }

  if (!texts) return null;
  const parseError = "parseError" in body ? body.parseError : undefined;
  const hasPretty = texts.pretty !== texts.raw || body.kind !== "text";

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center gap-1">
        {hasPretty && (
          <>
            <button
              aria-pressed={pretty}
              className={toggle(pretty)}
              onClick={() => setPrefs({ responseBodyView: "pretty" })}
              type="button"
            >
              Pretty
            </button>
            <button
              aria-pressed={!pretty}
              className={toggle(!pretty)}
              onClick={() => setPrefs({ responseBodyView: "raw" })}
              type="button"
            >
              Raw
            </button>
            <span className="mx-1 h-3 w-px bg-border" />
          </>
        )}
        <button
          aria-pressed={wrap}
          className={toggle(wrap)}
          onClick={() => setPrefs({ responseWrap: !wrap })}
          type="button"
        >
          Wrap
        </button>
        <button
          className={toggle(false)}
          onClick={() => {
            const v = editorRef.current;
            if (v) openSearchPanel(v);
          }}
          title="Search (⌘F inside the body)"
          type="button"
        >
          Search
        </button>
      </div>

      {truncation}
      {parseError && (
        <div className="flex items-center gap-1.5 rounded-md bg-destructive/5 px-3 py-1.5 text-destructive text-xs">
          <AlertTriangle className="size-3.5 shrink-0" />
          Not valid JSON: {parseError}
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-accent/30">
        <CodeMirror
          basicSetup={{
            autocompletion: false,
            foldGutter: pretty,
            highlightActiveLine: false,
            highlightActiveLineGutter: false,
            lineNumbers: true,
            searchKeymap: true,
          }}
          editable={false}
          extensions={extensions}
          onCreateEditor={(v) => {
            editorRef.current = v;
          }}
          readOnly
          theme="none"
          value={pretty ? texts.pretty : texts.raw}
        />
      </div>
    </div>
  );
}
