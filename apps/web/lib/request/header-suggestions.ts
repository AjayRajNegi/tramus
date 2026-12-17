/** Request header names offered as autocomplete suggestions. */
export const HEADER_NAMES = [
  "Accept",
  "Accept-Encoding",
  "Accept-Language",
  "Authorization",
  "Cache-Control",
  "Connection",
  "Content-Encoding",
  "Content-Language",
  "Content-Length",
  "Content-Type",
  "Cookie",
  "DNT",
  "Forwarded",
  "If-Match",
  "If-Modified-Since",
  "If-None-Match",
  "If-Unmodified-Since",
  "Origin",
  "Pragma",
  "Prefer",
  "Range",
  "Referer",
  "User-Agent",
  "X-API-Key",
  "X-Correlation-ID",
  "X-Forwarded-For",
  "X-Forwarded-Host",
  "X-Forwarded-Proto",
  "X-Request-ID",
  "X-Requested-With",
];

const MIME_TYPES = [
  "application/json",
  "application/xml",
  "application/x-www-form-urlencoded",
  "multipart/form-data",
  "text/plain",
  "text/html",
  "application/graphql",
  "application/octet-stream",
];

/** Common values per header name (lower-cased keys). */
export const HEADER_VALUES: Record<string, string[]> = {
  accept: ["*/*", ...MIME_TYPES],
  "accept-encoding": ["gzip, deflate, br", "gzip", "identity"],
  "accept-language": ["en-US,en;q=0.9", "en"],
  authorization: ["Bearer {{token}}", "Basic "],
  "cache-control": ["no-cache", "no-store", "max-age=0", "must-revalidate"],
  connection: ["keep-alive", "close"],
  "content-encoding": ["gzip", "deflate", "br"],
  "content-type": [
    ...MIME_TYPES,
    "application/json; charset=utf-8",
    "text/plain; charset=utf-8",
  ],
  dnt: ["1"],
  pragma: ["no-cache"],
  prefer: ["return=minimal", "return=representation"],
  "x-requested-with": ["XMLHttpRequest"],
};

export const headerValueSuggestions = (name: string) =>
  HEADER_VALUES[name.trim().toLowerCase()] ?? [];
