import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

export const editorTheme = EditorView.theme({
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

export const highlightStyle = HighlightStyle.define([
  { color: "#d946ef", tag: [t.propertyName, t.tagName] },
  { color: "#818cf8", tag: [t.string, t.attributeValue] },
  { color: "#f59e0b", tag: [t.number, t.integer, t.float, t.attributeName] },
  { color: "#14b8a6", tag: [t.bool, t.null, t.keyword] },
  { color: "inherit", tag: [t.brace, t.squareBracket, t.punctuation] },
]);

/** Theme and syntax colours shared by every editor. */
export const themeExtensions = [
  editorTheme,
  syntaxHighlighting(highlightStyle),
];

/** Theme plus line wrapping: the default for editable bodies. */
export const baseExtensions = [...themeExtensions, EditorView.lineWrapping];
