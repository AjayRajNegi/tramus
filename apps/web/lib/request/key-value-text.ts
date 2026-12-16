import type { KeyValue } from "@/lib/store/w/tab.store.types";

export type ParsedLine = { key: string; value: string; enabled: boolean };

/**
 * One row per line: `key: value` (or `key=value`). A line starting with `//`
 * is a disabled row. Blank lines are skipped.
 */
export function parseKeyValueLines(text: string): ParsedLine[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const enabled = !line.startsWith("//");
      const body = enabled ? line : line.replace(/^\/\/\s*/, "");
      const colon = body.indexOf(":");
      const eq = body.indexOf("=");
      const at = colon !== -1 ? colon : eq;
      return at === -1
        ? { enabled, key: body, value: "" }
        : {
            enabled,
            key: body.slice(0, at).trim(),
            value: body.slice(at + 1).trim(),
          };
    });
}

export const formatKeyValueLines = (rows: KeyValue[]) =>
  rows.map((r) => `${r.enabled ? "" : "// "}${r.key}: ${r.value}`).join("\n");
