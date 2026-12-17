import {
  classifyMime,
  MAX_RESPONSE_BYTES,
  mimeOf,
  REQUEST_TIMEOUT_MS,
  type TramusRequest,
  type TramusResult,
} from "@tramus/protocol";
import { isExtensionInstalled } from "@/lib/extension";
import { sendViaExtension } from "@/lib/extension/client";
import { buildMultipart } from "@/lib/helper/build-multipart";
import type { EndpointDraft } from "@/lib/store/w/tab.store.types";
import { prepareRequest } from "./prepare";
import { resolveDraft, type VariableContext } from "./variables";

const MAX_RESPONSE_SIZE = MAX_RESPONSE_BYTES;

export function decodeBody(
  bytes: ArrayBuffer,
  contentType: string | null,
): string {
  const charset =
    /charset=["']?([^;"'\s]+)/i.exec(contentType ?? "")?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

async function readBodyWithLimit(
  body: ReadableStream<Uint8Array> | null,
  limit: number,
): Promise<{ buffer: ArrayBuffer; truncated: boolean }> {
  if (!body) {
    return { buffer: new ArrayBuffer(0), truncated: false };
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;
  let truncated = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      if (value) {
        totalSize += value.length;
        if (totalSize > limit) {
          truncated = true;
          const remaining = limit - (totalSize - value.length);
          if (remaining > 0) {
            chunks.push(value.subarray(0, remaining));
          }
          break;
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalSize > limit ? limit : totalSize);
  let offset = 0;
  for (const chunk of chunks) {
    const toCopy = Math.min(chunk.length, combined.length - offset);
    combined.set(chunk.subarray(0, toCopy), offset);
    offset += toCopy;
  }

  return { buffer: combined.buffer, truncated };
}

/**
 * Build the wire request for a draft. Pass `ctx` to resolve {{variables}} and
 * "inherit" auth first. Throws on an invalid URL.
 */
function toTramusRequest(
  draft: EndpointDraft,
  ctx?: VariableContext,
): TramusRequest {
  const prepared = prepareRequest(ctx ? resolveDraft(draft, ctx) : draft);
  const headers = [...prepared.headers];

  let body: string | undefined;
  let bodyBase64: string | undefined;
  const pb = prepared.body;
  if (pb.kind === "text") {
    body = pb.text;
  } else if (pb.kind === "file") {
    bodyBase64 = pb.file.base64;
  } else if (pb.kind === "formdata") {
    const multipart = buildMultipart(pb.rows);
    if (multipart) {
      bodyBase64 = multipart.base64;
      const withoutType = headers.filter(
        ([k]) => k.toLowerCase() !== "content-type",
      );
      headers.length = 0;
      headers.push(...withoutType, ["Content-Type", multipart.contentType]);
    }
  }

  return {
    body,
    bodyBase64,
    headers,
    method: prepared.method,
    url: prepared.url,
  };
}

/** How the request left the browser. */
export type Transport = "extension" | "direct";

/** Connection phases from the Resource Timing API, in ms (direct fetch only). */
export type TimingPhases = {
  dns?: number;
  connect?: number;
  tls?: number;
};

export type SendResult = TramusResult & {
  requestId: string;
  via: Transport;
  phases?: TimingPhases;
};

/**
 * DNS/connect/TLS times for a URL just fetched. Cross-origin servers only
 * expose them with a `Timing-Allow-Origin` header; otherwise they read as 0
 * and are left out.
 */
function resourcePhases(url: string): TimingPhases | undefined {
  if (typeof performance === "undefined" || !performance.getEntriesByName) {
    return undefined;
  }
  const entries = performance.getEntriesByName(url, "resource");
  const e = entries[entries.length - 1] as
    | PerformanceResourceTiming
    | undefined;
  if (!e) return undefined;
  const ms = (n: number) => (n > 0 ? Math.round(n) : undefined);
  const tls =
    e.secureConnectionStart > 0
      ? ms(e.connectEnd - e.secureConnectionStart)
      : undefined;
  return {
    connect: ms(
      (e.secureConnectionStart > 0 ? e.secureConnectionStart : e.connectEnd) -
        e.connectStart,
    ),
    dns: ms(e.domainLookupEnd - e.domainLookupStart),
    tls,
  };
}

const base64ToBytes = (b64: string) =>
  Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

type SendOptions = {
  /** Aborting it cancels the request, whichever transport carries it. */
  signal?: AbortSignal;
  timeoutMs?: number;
};

export async function sendRequest(
  request: TramusRequest,
  { signal, timeoutMs = REQUEST_TIMEOUT_MS }: SendOptions = {},
): Promise<SendResult> {
  const requestId = request.id ?? crypto.randomUUID();
  const requestWithId = { ...request, id: requestId };

  const status = await isExtensionInstalled(500);

  if (status.installed) {
    const result = await sendViaExtension(requestWithId, timeoutMs, signal);
    return { ...result, requestId, via: "extension" };
  }

  const start = performance.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort("timeout"), timeoutMs);
  const onAbort = () => controller.abort("aborted");
  if (signal?.aborted) onAbort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const url = new URL(request.url);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return {
        error: {
          code: "INVALID_REQUEST",
          message: "Only http(s) URLs are supported",
        },
        ok: false,
        requestId,
        via: "direct",
      };
    }

    // File and multipart bodies arrive base64-encoded (bodyBase64); the
    // direct path used to drop them.
    const allowsBody = !["GET", "HEAD"].includes(request.method.toUpperCase());
    const body = !allowsBody
      ? undefined
      : request.bodyBase64 !== undefined
        ? base64ToBytes(request.bodyBase64)
        : request.body;

    const res = await fetch(url, {
      body,
      cache: "no-store",
      credentials: "omit",
      headers: request.headers,
      method: request.method,
      signal: controller.signal,
    });

    const ttfbMs = Math.round(performance.now() - start);
    const headers = [...res.headers.entries()];
    const kind = classifyMime(mimeOf(headers));
    const isBinary = kind === "image" || kind === "pdf" || kind === "binary";

    // Read body incrementally with size limit
    const { buffer, truncated } = await readBodyWithLimit(
      res.body,
      MAX_RESPONSE_SIZE,
    );

    return {
      ok: true,
      phases: resourcePhases(res.url || url.toString()),
      requestId,
      response: {
        body: isBinary
          ? ""
          : decodeBody(buffer, res.headers.get("content-type")),
        bodyBase64: isBinary ? bytesToBase64(buffer) : undefined,
        finalUrl: res.url,
        headers,
        redirected: res.redirected,
        sizeBytes: buffer.byteLength,
        status: res.status,
        statusText: res.statusText,
        timeMs: Math.round(performance.now() - start),
        truncated,
        ttfbMs,
      },
      via: "direct",
    };
  } catch (e) {
    if (controller.signal.aborted && controller.signal.reason === "aborted") {
      return {
        error: { code: "ABORTED", message: "Request aborted" },
        ok: false,
        requestId,
        via: "direct",
      };
    }
    if (controller.signal.aborted) {
      return {
        error: { code: "TIMEOUT", message: "Request timed out" },
        ok: false,
        requestId,
        via: "direct",
      };
    }
    return {
      error: {
        code: "NETWORK",
        message: e instanceof Error ? e.message : "Request failed",
      },
      ok: false,
      requestId,
      via: "direct",
    };
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onAbort);
  }
}

function bytesToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export { toTramusRequest };
