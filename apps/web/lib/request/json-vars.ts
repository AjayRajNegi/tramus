import { VARIABLE_PATTERN } from "./variables";

/**
 * JSON bodies may contain `{{variables}}`, inside strings or as bare values
 * (`{"id": {{userId}}}`). Neither is valid JSON until resolved, so these
 * helpers stand in for variables while parsing.
 */

/** Same-length stand-in, so parse error positions still line up. */
const masked = (text: string) =>
  text.replace(VARIABLE_PATTERN, (m) => "1".repeat(m.length));

/** Null when valid; otherwise the error message and its offset, if known. */
export function jsonError(
  text: string,
): { message: string; position: number | null } | null {
  if (!text.trim()) return null;
  try {
    JSON.parse(masked(text));
    return null;
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid JSON";
    const pos = /position (\d+)/.exec(message);
    return { message, position: pos ? Number(pos[1]) : null };
  }
}

/** Pretty-print, keeping variables as written. Null if the JSON is invalid. */
export function prettifyJson(text: string): string | null {
  const found: string[] = [];
  // A unique numeric sentinel per variable survives parse + stringify.
  const withSentinels = text.replace(VARIABLE_PATTERN, (m) => {
    found.push(m);
    return `7357${String(found.length - 1).padStart(6, "0")}9`;
  });
  try {
    const pretty = JSON.stringify(JSON.parse(withSentinels), null, 2);
    return pretty.replace(/7357(\d{6})9/g, (m, i: string) => {
      return found[Number(i)] ?? m;
    });
  } catch {
    return null;
  }
}
