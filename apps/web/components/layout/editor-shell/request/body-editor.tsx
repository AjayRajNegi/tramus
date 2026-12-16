"use client";

import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { type Diagnostic, linter } from "@codemirror/lint";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { MAX_REQUEST_FILE_BYTES } from "@tramus/protocol";
import CodeMirror, { type Extension } from "@uiw/react-codemirror";
import { AlertTriangleIcon, FileIcon } from "lucide-react";
import * as React from "react";
import { formatBytes, readFileValue, sizeError } from "@/lib/request/files";
import {
  jsonError as findJsonError,
  prettifyJson,
} from "@/lib/request/json-vars";
import { useActiveVariables } from "@/lib/request/use-variables";
import { VARIABLE_PATTERN, type Variables } from "@/lib/request/variables";
import type {
  BodyType,
  RawLanguage,
  RequestBody,
} from "@/lib/store/w/tab.store.types";
import { cn } from "@/lib/utils";
import { FileDrop } from "./file-drop";
import { FormDataEditor } from "./form-data-editor";
import { KeyValueEditor } from "./key-value-editor";

export const createBody = (patch: Partial<RequestBody> = {}): RequestBody => ({
  file: null,
  form: [],
  formData: [],
  json: "",
  raw: "",
  type: "none",
  ...patch,
});

type BodyEditorProps = {
  value: RequestBody;
  onChange: (value: RequestBody) => void;
  readOnly?: boolean;
  className?: string;
  ignoredReason?: string | null;
};

const BODY_TYPES: { value: BodyType; label: string }[] = [
  { label: "None", value: "none" },
  { label: "JSON", value: "json" },
  { label: "Form", value: "form" },
  { label: "Raw", value: "raw" },
  { label: "File", value: "file" },
  { label: "Form Data", value: "formdata" },
];

const RAW_LANGUAGES: { value: RawLanguage; label: string }[] = [
  { label: "Text", value: "text" },
  { label: "XML", value: "xml" },
  { label: "HTML", value: "html" },
  { label: "JavaScript", value: "javascript" },
  { label: "GraphQL", value: "graphql" },
];

const rawLanguageExtension: Record<RawLanguage, Extension[]> = {
  graphql: [],
  html: [html()],
  javascript: [javascript()],
  text: [],
  xml: [xml()],
};

const editorTheme = EditorView.theme({
  ".cm-activeLine": { backgroundColor: "rgba(128,128,128,0.10)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", opacity: 1 },
  ".cm-content": { caretColor: "currentColor", padding: "8px 0" },
  ".cm-foldPlaceholder": {
    backgroundColor: "rgba(128,128,128,0.2)",
    border: "none",
    color: "inherit",
  },
  ".cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
    color: "inherit",
    opacity: 0.45,
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 12px 0 16px" },
  ".cm-nonmatchingBracket": { outline: "1px solid rgb(239,68,68)" },
  ".cm-scroller": {
    fontFamily:
      "ui-monospace, SFMono-Regular, 'JetBrains Mono', Menlo, Consolas, monospace",
    lineHeight: "1.65",
  },
  ".cm-var-known, .cm-var-known *": {
    backgroundColor: "rgba(16,185,129,0.12)",
    borderRadius: "2px",
    color: "rgb(16,185,129) !important",
  },
  ".cm-var-unknown, .cm-var-unknown *": {
    backgroundColor: "rgba(239,68,68,0.12)",
    borderRadius: "2px",
    color: "rgb(239,68,68) !important",
  },
  "&": { backgroundColor: "transparent", fontSize: "13px" },
  "&.cm-focused": { outline: "none" },
  "&.cm-focused .cm-matchingBracket, .cm-matchingBracket": {
    backgroundColor: "rgba(99,102,241,0.2)",
    borderRadius: "2px",
    outline: "1px solid rgb(99,102,241)",
  },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "rgba(99,102,241,0.25)" },
});

const highlightStyle = HighlightStyle.define([
  { color: "#d946ef", tag: [t.propertyName, t.tagName] },
  { color: "#818cf8", tag: [t.string, t.attributeValue] },
  { color: "#f59e0b", tag: [t.number, t.integer, t.float, t.attributeName] },
  { color: "#14b8a6", tag: [t.bool, t.null, t.keyword] },
  { color: "inherit", tag: [t.brace, t.squareBracket, t.punctuation] },
]);

const baseExtensions = [
  editorTheme,
  syntaxHighlighting(highlightStyle),
  EditorView.lineWrapping,
];

function variableHighlighter(vars: Variables): Extension {
  const known = Decoration.mark({ class: "cm-var-known" });
  const unknown = Decoration.mark({ class: "cm-var-unknown" });
  const decorator = new MatchDecorator({
    decoration: (m) => (Object.hasOwn(vars, m[1]) ? known : unknown),
    regexp: new RegExp(VARIABLE_PATTERN.source, "g"),
  });
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = decorator.createDeco(view);
      }
      update(update: ViewUpdate) {
        this.decorations = decorator.updateDeco(update, this.decorations);
      }
    },
    { decorations: (v) => v.decorations },
  );
}

/** JSON linting that tolerates {{variables}}. */
const jsonVariableLinter = linter((view): Diagnostic[] => {
  const text = view.state.doc.toString();
  const error = findJsonError(text);
  if (!error) return [];
  const from = Math.min(error.position ?? 0, text.length);
  return [
    {
      from,
      message: error.message,
      severity: "error",
      to: Math.min(from + 1, text.length),
    },
  ];
});

export function BodyEditor({
  value,
  onChange,
  readOnly = false,
  className,
  ignoredReason,
}: BodyEditorProps) {
  const vars = useActiveVariables();
  const [fileError, setFileError] = React.useState<string | null>(null);
  const set = (patch: Partial<RequestBody>) => onChange({ ...value, ...patch });

  const rawLanguage = value.rawLanguage ?? "text";

  const jsonError = React.useMemo(
    () => (value.type === "json" ? findJsonError(value.json) : null),
    [value.type, value.json],
  );

  const extensions = React.useMemo(
    () => [
      ...baseExtensions,
      variableHighlighter(vars),
      ...(value.type === "json"
        ? [json(), jsonVariableLinter]
        : rawLanguageExtension[rawLanguage]),
    ],
    [vars, value.type, rawLanguage],
  );

  const prettify = () => {
    const pretty = prettifyJson(value.json);
    if (pretty !== null) set({ json: pretty });
  };

  const chooseFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const error = sizeError(file.size, 0, MAX_REQUEST_FILE_BYTES);
    setFileError(error);
    if (error) return;
    set({ file: await readFileValue(file) });
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border border-accent/30 text-sm",
        className,
      )}
    >
      {/* Type switcher */}
      <div className="flex items-center justify-between gap-2 border-accent/30 border-b bg-muted/50 px-2 py-1.5">
        <div
          aria-label="Body type"
          className="flex flex-wrap gap-1"
          role="radiogroup"
        >
          {BODY_TYPES.map((type) => {
            const active = value.type === type.value;
            return (
              <button
                aria-checked={active}
                className={cn(
                  "rounded px-2.5 py-1 font-medium text-xs transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                  readOnly && "pointer-events-none",
                )}
                disabled={readOnly && !active}
                key={type.value}
                onClick={() => set({ type: type.value })}
                role="radio"
                type="button"
              >
                {type.label}
              </button>
            );
          })}
        </div>

        {value.type === "json" && !readOnly && (
          <button
            className="rounded px-2 py-1 text-muted-foreground text-xs hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
            disabled={!value.json.trim() || jsonError !== null}
            onClick={prettify}
            title="Prettify (⌘⇧F)"
            type="button"
          >
            Prettify
          </button>
        )}

        {value.type === "raw" && (
          <label className="flex items-center gap-1.5 text-muted-foreground text-xs">
            Format
            <select
              className="rounded border border-accent/30 bg-background px-1.5 py-0.5 text-foreground text-xs"
              disabled={readOnly}
              onChange={(e) =>
                set({ rawLanguage: e.target.value as RawLanguage })
              }
              value={rawLanguage}
            >
              {RAW_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {ignoredReason && value.type !== "none" && (
        <div className="flex items-center gap-1.5 border-accent/30 border-b bg-amber-500/10 px-3 py-1.5 text-amber-700 text-xs dark:text-amber-400">
          <AlertTriangleIcon className="size-3.5 shrink-0" />
          {ignoredReason}
        </div>
      )}

      {/* Body */}
      {value.type === "none" && (
        <div className="px-3 py-10 text-center text-muted-foreground text-xs">
          This request does not have a body.
        </div>
      )}

      {value.type === "form" && (
        <KeyValueEditor
          className="rounded-none border-0"
          keyPlaceholder="Field"
          onChange={(form) => set({ form })}
          readOnly={readOnly}
          rows={value.form}
        />
      )}

      {(value.type === "json" || value.type === "raw") && (
        <>
          <CodeMirror
            basicSetup={{
              autocompletion: false,
              bracketMatching: true,
              closeBrackets: true,
              foldGutter: true,
              highlightActiveLine: true,
              highlightActiveLineGutter: true,
              lineNumbers: true,
              lintKeymap: false,
              searchKeymap: false,
            }}
            className="min-h-[200px]"
            editable={!readOnly}
            extensions={extensions}
            height="auto"
            key={value.type}
            maxHeight="480px"
            minHeight="200px"
            onChange={(next) =>
              set(value.type === "json" ? { json: next } : { raw: next })
            }
            placeholder={value.type === "json" ? '{\n  "key": "value"\n}' : ""}
            readOnly={readOnly}
            theme="none"
            value={value.type === "json" ? value.json : value.raw}
          />
          {jsonError && (
            <div className="truncate border-accent/30 border-t bg-destructive/5 px-3 py-1.5 text-destructive text-xs">
              {jsonError.message}
            </div>
          )}
        </>
      )}

      {value.type === "file" && (
        <div className="space-y-2 p-3">
          {value.file ? (
            <div className="flex items-center gap-3 rounded border bg-muted/30 p-3">
              <FileIcon className="size-6 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-mono text-sm">
                  {value.file.name}
                </div>
                <div className="text-muted-foreground text-xs">
                  {value.file.type || "unknown"} -{" "}
                  {formatBytes(value.file.size)}
                </div>
              </div>
              {!readOnly && (
                <button
                  className="text-muted-foreground text-sm hover:text-foreground"
                  onClick={() => set({ file: null })}
                  type="button"
                >
                  Remove
                </button>
              )}
            </div>
          ) : (
            <FileDrop
              disabled={readOnly}
              hint={`Up to ${formatBytes(MAX_REQUEST_FILE_BYTES)}`}
              onFiles={chooseFile}
            />
          )}
          {fileError && (
            <p className="text-destructive text-xs" role="alert">
              {fileError}
            </p>
          )}
        </div>
      )}

      {value.type === "formdata" && (
        <FormDataEditor
          onChange={(formData) => set({ formData })}
          readOnly={readOnly}
          rows={value.formData ?? []}
        />
      )}
    </div>
  );
}
