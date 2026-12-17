import { current, isDraft } from "immer";
import type { ResponseBody, ResponseState } from "./response.store.types";
import type { EndpointDraft, KeyValue } from "./tab.store.types";
import type { NodeOutcome } from "./types";

export const clone = <T>(value: T): T =>
  structuredClone(isDraft(value) ? (current(value as never) as T) : value);

export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
    if (!deepEqual(ra[key], rb[key])) return false;
  }
  return true;
}

// Keep {{variables}} readable in the URL bar; `new URL()` encodes the braces
// when the request is actually sent.
const encodeQueryPart = (s: string) =>
  encodeURIComponent(s).replace(/%7B/g, "{").replace(/%7D/g, "}");

export const buildUrl = (url: string, params: KeyValue[]): string => {
  const [withoutHash = "", hash = ""] = url.split("#");
  const [base = ""] = withoutHash.split("?");

  const query = params
    .filter((p) => p.enabled && p.key.trim() !== "")
    .map((p) => `${encodeQueryPart(p.key.trim())}=${encodeQueryPart(p.value)}`)
    .join("&");

  return `${base}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
};

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, " "));
  } catch {
    return s;
  }
};

/**
 * Derive the params table from a URL the user typed. The URL's query becomes
 * the enabled rows (reusing existing row ids by position so React keys stay
 * stable); disabled rows are kept because they never appear in the URL.
 */
export const paramsFromUrl = (url: string, current: KeyValue[]): KeyValue[] => {
  const [withoutHash = ""] = url.split("#");
  const qIndex = withoutHash.indexOf("?");
  const query = qIndex === -1 ? "" : withoutHash.slice(qIndex + 1);

  const enabled = current.filter((p) => p.enabled);
  const disabled = current.filter((p) => !p.enabled);

  const parsed = query
    .split("&")
    .filter((segment) => segment !== "")
    .map((segment, i): KeyValue => {
      const eq = segment.indexOf("=");
      const key = safeDecode(eq === -1 ? segment : segment.slice(0, eq));
      const value = eq === -1 ? "" : safeDecode(segment.slice(eq + 1));
      return {
        enabled: true,
        id: enabled[i]?.id ?? crypto.randomUUID(),
        key,
        value,
      };
    });

  return [...parsed, ...disabled];
};

export const normalizeDraft = (draft: EndpointDraft): EndpointDraft => {
  const copy = clone(draft);
  copy.url = buildUrl(copy.url, copy.params);
  return copy;
};

export function stripFileContents(draft: EndpointDraft): EndpointDraft {
  const copy = clone(draft);
  if (copy.body.file) copy.body.file.base64 = "";
  for (const row of copy.body.formData) {
    for (const f of row.files) f.base64 = "";
  }
  return copy;
}

export const defaultEndpointName = (d: EndpointDraft) =>
  `${d.method} ${d.path || d.url}`;

/** Name given to a "+" draft until it's saved or renamed. */
export const UNTITLED_REQUEST = "Untitled request";

/** "GET /users" from a draft, for naming a draft on its first save. */
export function endpointNameFromDraft(d: EndpointDraft): string {
  const url = d.url.trim().split(/[?#]/)[0] ?? "";
  const withoutOrigin = url
    .replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "")
    .replace(/^\{\{[^}]*\}\}/, "");
  const label =
    withoutOrigin && withoutOrigin !== "/"
      ? withoutOrigin
      : url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "") || "request";
  return `${d.method} ${label}`;
}

export function makeDraft(
  method: EndpointDraft["method"],
  path: string,
  json = "",
): EndpointDraft {
  return {
    authorization: { password: "", token: "", type: "none", username: "" },
    body: {
      file: null,
      form: [],
      formData: [],
      json,
      raw: "",
      type: json ? "json" : "none",
    },
    headers: [],
    method,
    params: [],
    path,
    url: path,
  };
}

export const revokeBody = (body: ResponseBody) => {
  if ("objectUrl" in body) URL.revokeObjectURL(body.objectUrl);
};

export const revokeResponseUrl = (state: ResponseState | undefined) => {
  if (state?.phase === "success") revokeBody(state.response.body);
};

export function outcomeFromStatus(
  status: number,
  durationMs: number,
): NodeOutcome {
  return status < 400
    ? { durationMs, state: "success", status }
    : { durationMs, state: "failure", status };
}
