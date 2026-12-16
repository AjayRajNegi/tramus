import { paramsFromUrl } from "@/lib/store/w/helpers";
import type {
  Authorization,
  EndpointDraft,
  FormDataRow,
  HttpMethod,
  KeyValue,
  RawLanguage,
  RequestBody,
} from "@/lib/store/w/tab.store.types";
import { HTTP_METHODS } from "@/lib/store/w/tab.store.types";
import type { PreparedRequest } from "./prepare";

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

export const looksLikeCurl = (text: string) => /^\s*curl\s/i.test(text);

/** Split a shell command line into words (POSIX quoting, `$'..'`, `\` line continuations). */
export function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inToken = false;
  let i = 0;

  const ansiEscapes: Record<string, string> = {
    "'": "'",
    '"': '"',
    "\\": "\\",
    n: "\n",
    r: "\r",
    t: "\t",
  };

  while (i < input.length) {
    const c = input[i];

    if (c === "\\" && (input[i + 1] === "\n" || input[i + 1] === "\r")) {
      // Line continuation.
      i += input[i + 1] === "\r" && input[i + 2] === "\n" ? 3 : 2;
      continue;
    }
    if (/\s/.test(c)) {
      if (inToken) tokens.push(current);
      current = "";
      inToken = false;
      i++;
      continue;
    }
    inToken = true;

    if (c === "'") {
      const end = input.indexOf("'", i + 1);
      const stop = end === -1 ? input.length : end;
      current += input.slice(i + 1, stop);
      i = stop + 1;
    } else if (c === "$" && input[i + 1] === "'") {
      i += 2;
      while (i < input.length && input[i] !== "'") {
        if (input[i] === "\\" && i + 1 < input.length) {
          current += ansiEscapes[input[i + 1]] ?? input[i + 1];
          i += 2;
        } else {
          current += input[i++];
        }
      }
      i++;
    } else if (c === '"') {
      i++;
      while (i < input.length && input[i] !== '"') {
        if (input[i] === "\\" && /["\\$`\n]/.test(input[i + 1] ?? "")) {
          if (input[i + 1] !== "\n") current += input[i + 1];
          i += 2;
        } else {
          current += input[i++];
        }
      }
      i++;
    } else if (c === "\\") {
      current += input[i + 1] ?? "";
      i += 2;
    } else {
      current += c;
      i++;
    }
  }
  if (inToken) tokens.push(current);
  return tokens;
}

const VALUE_FLAGS = new Set([
  "-X",
  "--request",
  "-H",
  "--header",
  "-d",
  "--data",
  "--data-ascii",
  "--data-raw",
  "--data-binary",
  "--data-urlencode",
  "--json",
  "-F",
  "--form",
  "--form-string",
  "-u",
  "--user",
  "-b",
  "--cookie",
  "-A",
  "--user-agent",
  "-e",
  "--referer",
  "--url",
  "-o",
  "--output",
  "-m",
  "--max-time",
  "--connect-timeout",
  "-w",
  "--write-out",
  "--retry",
  "-x",
  "--proxy",
  "--cert",
  "-E",
  "--key",
  "--cacert",
  "-c",
  "--cookie-jar",
  "-K",
  "--config",
  "--limit-rate",
  "--max-redirs",
  "--resolve",
  "-T",
  "--upload-file",
  "--oauth2-bearer",
  "-r",
  "--range",
  "--proxy-user",
  "-U",
]);
/** Short flags whose value may be glued on: `-XPOST`, `-HAccept:x`. */
const SHORT_VALUE_FLAGS = new Set([..."XHdFubAeomwxEcKTrU"]);

type ParsedCurl = {
  method?: string;
  url?: string;
  headers: [string, string][];
  data: string[];
  json?: string;
  form: { key: string; value: string; file: boolean }[];
  user?: string;
  bearer?: string;
  get: boolean;
  head: boolean;
};

function readArgs(tokens: string[]): ParsedCurl {
  const out: ParsedCurl = {
    data: [],
    form: [],
    get: false,
    head: false,
    headers: [],
  };

  const apply = (flag: string, value: string) => {
    switch (flag) {
      case "-X":
      case "--request":
        out.method = value.toUpperCase();
        break;
      case "-H":
      case "--header": {
        const i = value.indexOf(":");
        if (i > 0)
          out.headers.push([
            value.slice(0, i).trim(),
            value.slice(i + 1).trim(),
          ]);
        break;
      }
      case "-d":
      case "--data":
      case "--data-ascii":
      case "--data-raw":
      case "--data-binary":
        out.data.push(value);
        break;
      case "--data-urlencode": {
        const i = value.indexOf("=");
        out.data.push(
          i === -1
            ? encodeURIComponent(value)
            : `${value.slice(0, i)}=${encodeURIComponent(value.slice(i + 1))}`,
        );
        break;
      }
      case "--json":
        out.json = (out.json ?? "") + value;
        break;
      case "-F":
      case "--form":
      case "--form-string": {
        const i = value.indexOf("=");
        if (i <= 0) break;
        const key = value.slice(0, i);
        let v = value.slice(i + 1);
        const file = flag !== "--form-string" && v.startsWith("@");
        if (file) v = v.slice(1).split(";")[0];
        out.form.push({ file, key, value: v });
        break;
      }
      case "-u":
      case "--user":
        out.user = value;
        break;
      case "--oauth2-bearer":
        out.bearer = value;
        break;
      case "-b":
      case "--cookie":
        if (value.includes("=")) out.headers.push(["Cookie", value]);
        break;
      case "-A":
      case "--user-agent":
        out.headers.push(["User-Agent", value]);
        break;
      case "-e":
      case "--referer":
        out.headers.push(["Referer", value]);
        break;
      case "--url":
        out.url = value;
        break;
      // Everything else in VALUE_FLAGS takes a value we don't need.
    }
  };

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "--") {
      out.url ??= tokens[i + 1];
      break;
    }
    if (t.startsWith("--")) {
      const eq = t.indexOf("=");
      const name = eq === -1 ? t : t.slice(0, eq);
      if (VALUE_FLAGS.has(name)) {
        apply(name, eq === -1 ? (tokens[++i] ?? "") : t.slice(eq + 1));
      } else if (name === "--get") out.get = true;
      else if (name === "--head") out.head = true;
      continue;
    }
    if (t.startsWith("-") && t.length > 1) {
      // A group of short flags, e.g. -sSL, -XPOST, -H 'x: y'.
      for (let j = 1; j < t.length; j++) {
        const f = t[j];
        if (SHORT_VALUE_FLAGS.has(f)) {
          const rest = t.slice(j + 1);
          apply(`-${f}`, rest !== "" ? rest : (tokens[++i] ?? ""));
          break;
        }
        if (f === "G") out.get = true;
        if (f === "I") out.head = true;
      }
      continue;
    }
    out.url ??= t;
  }
  return out;
}

const rows = (pairs: [string, string][]): KeyValue[] =>
  pairs.map(([key, value]) => ({
    enabled: true,
    id: crypto.randomUUID(),
    key,
    value,
  }));

function decodeForm(text: string): [string, string][] {
  return text
    .split("&")
    .filter(Boolean)
    .map((part) => {
      const i = part.indexOf("=");
      const dec = (s: string) => {
        try {
          return decodeURIComponent(s.replace(/\+/g, " "));
        } catch {
          return s;
        }
      };
      return i === -1
        ? [dec(part), ""]
        : [dec(part.slice(0, i)), dec(part.slice(i + 1))];
    });
}

const rawLanguageFor = (contentType: string): RawLanguage => {
  if (/xml/.test(contentType)) return "xml";
  if (/html/.test(contentType)) return "html";
  if (/javascript|ecmascript/.test(contentType)) return "javascript";
  if (/graphql/.test(contentType)) return "graphql";
  return "text";
};

const tryPrettyJson = (text: string): string | null => {
  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== "object") return null;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return null;
  }
};

export type CurlImport = Pick<
  EndpointDraft,
  "method" | "url" | "params" | "headers" | "body" | "authorization"
>;

/** Parse a `curl` command into draft fields. Returns null if it isn't one. */
export function parseCurl(command: string): CurlImport | null {
  const tokens = tokenize(command.trim());
  if (tokens[0]?.toLowerCase() !== "curl") return null;
  const p = readArgs(tokens);
  if (!p.url) return null;

  let url = p.url;
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url)) url = `http://${url}`;

  let headers = [...p.headers];
  const headerValue = (name: string) =>
    headers.find(([k]) => k.toLowerCase() === name)?.[1] ?? "";
  const dropHeader = (name: string) => {
    headers = headers.filter(([k]) => k.toLowerCase() !== name);
  };

  // Auth
  let authorization: Authorization = {
    password: "",
    token: "",
    type: "none",
    username: "",
  };
  const authHeader = headerValue("authorization");
  if (p.bearer || /^bearer\s+/i.test(authHeader)) {
    authorization = {
      ...authorization,
      token: p.bearer ?? authHeader.replace(/^bearer\s+/i, ""),
      type: "bearer",
    };
    dropHeader("authorization");
  } else if (p.user !== undefined) {
    const i = p.user.indexOf(":");
    authorization = {
      ...authorization,
      password: i === -1 ? "" : p.user.slice(i + 1),
      type: "basic",
      username: i === -1 ? p.user : p.user.slice(0, i),
    };
  }

  // Body
  const body: RequestBody = {
    file: null,
    form: [],
    formData: [],
    json: "",
    raw: "",
    type: "none",
  };
  const data = p.data.join("&");
  const contentType = headerValue("content-type").toLowerCase();

  if (p.get && data) {
    url += (url.includes("?") ? "&" : "?") + data;
  } else if (p.json !== undefined) {
    body.type = "json";
    body.json = tryPrettyJson(p.json) ?? p.json;
    if (!headerValue("content-type"))
      headers.push(["Content-Type", "application/json"]);
    if (!headerValue("accept")) headers.push(["Accept", "application/json"]);
  } else if (p.form.length > 0) {
    body.type = "formdata";
    body.formData = p.form.map(
      (f): FormDataRow => ({
        enabled: true,
        files: [],
        id: crypto.randomUUID(),
        key: f.key,
        kind: f.file ? "file" : "text",
        // Local files can't be read from a pasted command: keep the name as a hint.
        text: f.file ? "" : f.value,
      }),
    );
    dropHeader("content-type");
  } else if (data) {
    const pretty = tryPrettyJson(data);
    if (contentType.includes("json") || (!contentType && pretty)) {
      body.type = "json";
      body.json = pretty ?? data;
    } else if (
      contentType.includes("x-www-form-urlencoded") ||
      (!contentType && /^[^=&\s]+=[^&]*(&[^=&\s]+=[^&]*)*$/.test(data))
    ) {
      body.type = "form";
      body.form = rows(decodeForm(data));
    } else {
      body.type = "raw";
      body.raw = data;
      body.rawLanguage = rawLanguageFor(contentType);
    }
  }

  let method = (p.method ??
    (p.head
      ? "HEAD"
      : data || p.json !== undefined || p.form.length
        ? "POST"
        : "GET")) as string;
  if (p.get && !p.method) method = "GET";
  if (!(HTTP_METHODS as readonly string[]).includes(method)) method = "GET";

  return {
    authorization,
    body,
    headers: rows(headers),
    method: method as HttpMethod,
    params: paramsFromUrl(url, []),
    url,
  };
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

export function toCurl(req: PreparedRequest): string {
  const first = ["curl"];
  if (req.method === "HEAD") first.push("--head");
  else if (req.method !== "GET") first.push(`-X ${req.method}`);
  first.push(shellQuote(req.url));
  const parts: string[] = [first.join(" ")];
  for (const [k, v] of req.headers)
    parts.push(`-H ${shellQuote(`${k}: ${v}`)}`);

  const b = req.body;
  if (b.kind === "text") parts.push(`--data-raw ${shellQuote(b.text)}`);
  if (b.kind === "file")
    parts.push(`--data-binary ${shellQuote(`@${b.file.name}`)}`);
  if (b.kind === "formdata") {
    for (const row of b.rows) {
      if (row.kind === "text") {
        parts.push(`-F ${shellQuote(`${row.key}=${row.text}`)}`);
      } else {
        for (const f of row.files)
          parts.push(`-F ${shellQuote(`${row.key}=@${f.name}`)}`);
      }
    }
  }
  return parts.join(" \\\n  ");
}

export function toFetch(req: PreparedRequest): string {
  const q = (s: string) => JSON.stringify(s);
  const lines: string[] = [];
  const b = req.body;

  if (b.kind === "formdata") {
    lines.push("const body = new FormData();");
    for (const row of b.rows) {
      if (row.kind === "text") {
        lines.push(`body.append(${q(row.key)}, ${q(row.text)});`);
      } else {
        for (const f of row.files) {
          lines.push(
            `body.append(${q(row.key)}, file, ${q(f.name)}); // a File or Blob`,
          );
        }
      }
    }
    lines.push("");
  }

  const options: string[] = [`  method: ${q(req.method)},`];
  // fetch() sets the multipart boundary itself.
  const headers =
    b.kind === "formdata"
      ? req.headers.filter(([k]) => k.toLowerCase() !== "content-type")
      : req.headers;
  if (headers.length) {
    options.push("  headers: {");
    for (const [k, v] of headers) options.push(`    ${q(k)}: ${q(v)},`);
    options.push("  },");
  }
  if (b.kind === "text") options.push(`  body: ${q(b.text)},`);
  if (b.kind === "file") options.push(`  body: file, // ${b.file.name}`);
  if (b.kind === "formdata") options.push("  body,");

  lines.push(`const response = await fetch(${q(req.url)}, {`);
  lines.push(...options);
  lines.push("});");
  return lines.join("\n");
}
