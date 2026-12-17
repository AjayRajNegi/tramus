import { buildUrl } from "@/lib/store/w/helpers";
import type {
  Authorization,
  EndpointDraft,
  FileValue,
  FormDataRow,
  RawLanguage,
} from "@/lib/store/w/tab.store.types";

export const BODYLESS_METHODS = ["GET", "HEAD"] as const;

export const methodAllowsBody = (method: string) =>
  !(BODYLESS_METHODS as readonly string[]).includes(method.toUpperCase());

export const RAW_CONTENT_TYPES: Record<RawLanguage, string> = {
  graphql: "application/graphql",
  html: "text/html",
  javascript: "application/javascript",
  text: "text/plain",
  xml: "application/xml",
};

const toBase64 = (input: string) => {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
};

/** The `Authorization` header value for bearer/basic auth, else null. */
export function buildAuthorizationHeader(auth: Authorization): string | null {
  if (auth.type === "bearer" && auth.token) {
    return `Bearer ${auth.token}`;
  }
  if (auth.type === "basic" && (auth.username || auth.password)) {
    return `Basic ${toBase64(`${auth.username}:${auth.password}`)}`;
  }
  return null;
}

/** Name of the header the auth settings will write, if any. */
export function authHeaderName(auth: Authorization): string | null {
  if (auth.type === "bearer" || auth.type === "basic") return "Authorization";
  if (auth.type === "apikey" && (auth.apiKeyIn ?? "header") === "header") {
    return auth.apiKeyName?.trim() || null;
  }
  return null;
}

export type PreparedBody =
  | { kind: "none" }
  | { kind: "text"; text: string }
  | { kind: "file"; file: FileValue }
  | { kind: "formdata"; rows: FormDataRow[] };

/** The request as it goes on the wire, before the body is encoded. */
export type PreparedRequest = {
  method: string;
  url: string;
  headers: [string, string][];
  body: PreparedBody;
};

const hasHeader = (headers: [string, string][], name: string) =>
  headers.some(([k]) => k.toLowerCase() === name.toLowerCase());

/**
 * Work out the final URL, headers and body. Expects a draft whose variables
 * are already resolved (see `resolveDraft`). Throws on an invalid URL.
 */
export function prepareRequest(draft: EndpointDraft): PreparedRequest {
  let headers: [string, string][] = draft.headers
    .filter((h) => h.enabled && h.key.trim() !== "")
    .map((h) => [h.key.trim(), h.value]);

  const auth = draft.authorization;
  const authHeader = buildAuthorizationHeader(auth);
  if (authHeader) {
    headers = headers.filter(([k]) => k.toLowerCase() !== "authorization");
    headers.push(["Authorization", authHeader]);
  }

  // The params table is the source of truth for the query string.
  const url = new URL(buildUrl(draft.url, draft.params));

  const apiKeyName = auth.apiKeyName?.trim();
  if (auth.type === "apikey" && apiKeyName) {
    const value = auth.apiKeyValue ?? "";
    if ((auth.apiKeyIn ?? "header") === "query") {
      url.searchParams.set(apiKeyName, value);
    } else {
      headers = headers.filter(
        ([k]) => k.toLowerCase() !== apiKeyName.toLowerCase(),
      );
      headers.push([apiKeyName, value]);
    }
  }

  const setContentType = (value: string) => {
    if (!hasHeader(headers, "content-type")) {
      headers.push(["Content-Type", value]);
    }
  };

  let body: PreparedBody = { kind: "none" };
  const b = draft.body;
  if (b.type === "json" && b.json.trim()) {
    body = { kind: "text", text: b.json };
    setContentType("application/json");
  } else if (b.type === "raw" && b.raw.trim()) {
    body = { kind: "text", text: b.raw };
    setContentType(RAW_CONTENT_TYPES[b.rawLanguage ?? "text"]);
  } else if (b.type === "form") {
    const form = new URLSearchParams();
    for (const f of b.form) {
      if (f.enabled && f.key.trim() !== "") form.append(f.key.trim(), f.value);
    }
    const text = form.toString();
    if (text) {
      body = { kind: "text", text };
      setContentType("application/x-www-form-urlencoded");
    }
  } else if (b.type === "file" && b.file) {
    body = { file: b.file, kind: "file" };
    setContentType(b.file.type || "application/octet-stream");
  } else if (b.type === "formdata") {
    const rows = b.formData.filter((r) => r.enabled && r.key.trim() !== "");
    if (rows.length > 0) body = { kind: "formdata", rows };
  }

  if (!methodAllowsBody(draft.method)) body = { kind: "none" };

  return { body, headers, method: draft.method, url: url.toString() };
}

/** True when the draft has a body that its method will drop. */
export function bodyIgnored(draft: EndpointDraft): boolean {
  if (methodAllowsBody(draft.method)) return false;
  const b = draft.body;
  switch (b.type) {
    case "none":
      return false;
    case "json":
      return b.json.trim() !== "";
    case "raw":
      return b.raw.trim() !== "";
    case "form":
      return b.form.some((f) => f.enabled && f.key.trim());
    case "file":
      return !!b.file;
    case "formdata":
      return b.formData.some((f) => f.enabled && f.key.trim());
  }
}
