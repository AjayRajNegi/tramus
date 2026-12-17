import { REQUEST_TIMEOUT_MS } from "@tramus/protocol";
import type { RequestFailure } from "@/lib/store/w/response.store.types";

export type FailureExplanation = {
  title: string;
  /** What the user can do about it. */
  hint?: string;
  /** Show the "install the extension" call to action. */
  suggestExtension?: boolean;
};

const EXTENSION = "the Tramus Interceptor extension";

function hostOf(url: string | undefined): URL | null {
  if (!url) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** localhost, loopback, link-local and RFC 1918 private addresses. */
export function isPrivateHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h === "::1") return true;
  if (h.endsWith(".local") || h.endsWith(".internal")) return true;
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(h);
  if (!m) {
    // IPv6 unique-local (fc00::/7) and link-local (fe80::/10).
    return h.includes(":") && /^(fc|fd|fe[89ab])/.test(h);
  }
  const [a, b] = [Number(m[1]), Number(m[2])];
  return (
    a === 127 ||
    a === 10 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

const matches = (message: string, ...patterns: RegExp[]) =>
  patterns.some((p) => p.test(message));

/** Turn a failure into a title and a hint a person can act on. */
export function explainFailure(
  failure: RequestFailure,
  pageProtocol = typeof location !== "undefined" ? location.protocol : "https:",
): FailureExplanation {
  const { code, message, transport } = failure;
  const target = hostOf(failure.url);
  const host = target?.host ?? "the server";

  switch (code) {
    case "aborted":
      return { title: "Request cancelled" };
    case "timeout":
      return {
        hint: `No response from ${host} within ${REQUEST_TIMEOUT_MS / 1000} seconds. Check that the server is running and reachable, or that it isn't stuck on a slow operation.`,
        title: "Request timed out",
      };
    case "invalid_url":
      return {
        hint: "Use a full address starting with http:// or https://. If the URL uses {{variables}}, check they are defined in the active environment.",
        title: "Invalid URL",
      };
  }

  // Sent through the extension: no CORS limits, so the error is real.
  if (transport === "extension") {
    if (matches(message, /background unreachable/i)) {
      return {
        hint: `${EXTENSION} didn't answer. Reload the extension (or this page) and try again.`,
        title: "Extension not responding",
      };
    }
    if (matches(message, /NAME_NOT_RESOLVED|getaddrinfo|ENOTFOUND|dns/i)) {
      return {
        hint: `Couldn't find ${host}. Check the spelling of the address.`,
        title: "Host not found",
      };
    }
    if (matches(message, /CERT|SSL|TLS|certificate/i)) {
      return {
        hint: `${host} has a certificate problem (expired, self-signed or for another name).`,
        title: "TLS / certificate error",
      };
    }
    return {
      hint: `Couldn't connect to ${host}. Check the server is running and the port is right.`,
      title: "Couldn't connect",
    };
  }

  // Direct fetch: browsers report CORS blocks, mixed content, private-network
  // blocks and refused connections all as the same "Failed to fetch".
  if (
    target &&
    pageProtocol === "https:" &&
    target.protocol === "http:" &&
    !isPrivateHost(target.hostname)
  ) {
    return {
      hint: `This page is served over HTTPS, so the browser blocks plain-HTTP requests to ${host}. Use https://, or send it through ${EXTENSION}.`,
      suggestExtension: true,
      title: "Blocked: insecure (HTTP) request",
    };
  }
  if (target && isPrivateHost(target.hostname)) {
    return {
      hint: `Browsers block web pages from calling localhost and private-network addresses unless the server allows it. Install ${EXTENSION} to reach ${host}, and make sure the server is running.`,
      suggestExtension: true,
      title: "Couldn't reach a local server",
    };
  }
  return {
    hint: `Most likely CORS: ${host} didn't allow requests from this site (it needs an Access-Control-Allow-Origin header). It may also be down or the address mistyped. ${EXTENSION} sends requests without CORS limits.`,
    suggestExtension: true,
    title: "Blocked by the browser (CORS or network)",
  };
}
