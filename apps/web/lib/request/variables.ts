import { clone } from "@/lib/store/w/helpers";
import type {
  Authorization,
  EndpointDraft,
  KeyValue,
} from "@/lib/store/w/tab.store.types";
import type { Environment, Workspace } from "@/lib/store/w/types";

/** `{{name}}`: letters, digits, `_`, `-` and `.`; spaces inside braces allowed. */
export const VARIABLE_PATTERN = /\{\{\s*([\w.-]+)\s*\}\}/g;

export type Variables = Record<string, string>;

export type VariableContext = {
  variables: Variables;
  /** Auth used when a request's auth type is "inherit". */
  workspaceAuth: Authorization;
};

/** Enabled variables of an environment (later rows win). */
export function environmentVariables(env: Environment | undefined): Variables {
  const out: Variables = {};
  for (const v of env?.variables ?? []) {
    if (v.enabled && v.key.trim()) out[v.key.trim()] = v.value;
  }
  return out;
}

/** Enabled variables of the workspace's active environment. */
export function activeVariables(w: Workspace | undefined): Variables {
  return environmentVariables(
    w?.activeEnvironmentId
      ? w.environments?.[w.activeEnvironmentId]
      : undefined,
  );
}

export function variableContext(w: Workspace | undefined): VariableContext {
  return {
    variables: activeVariables(w),
    workspaceAuth: w?.authorization ?? {
      password: "",
      token: "",
      type: "none",
      username: "",
    },
  };
}

/** Replace known variables; unknown ones are left as-is so they stay visible. */
export function resolveText(text: string, vars: Variables): string {
  if (!text.includes("{{")) return text;
  return text.replace(VARIABLE_PATTERN, (match, name: string) =>
    Object.hasOwn(vars, name) ? vars[name] : match,
  );
}

export function variableNames(text: string): string[] {
  if (!text.includes("{{")) return [];
  return [...text.matchAll(VARIABLE_PATTERN)].map((m) => m[1]);
}

const resolveRows = (rows: KeyValue[], vars: Variables): KeyValue[] =>
  rows.map((r) => ({
    ...r,
    key: resolveText(r.key, vars),
    value: resolveText(r.value, vars),
  }));

const resolveAuth = (a: Authorization, vars: Variables): Authorization => ({
  ...a,
  apiKeyName: resolveText(a.apiKeyName ?? "", vars),
  apiKeyValue: resolveText(a.apiKeyValue ?? "", vars),
  password: resolveText(a.password, vars),
  token: resolveText(a.token, vars),
  username: resolveText(a.username, vars),
});

/** Every text the request will send, for finding variables in use. */
function draftTexts(d: EndpointDraft, auth: Authorization): string[] {
  return [
    d.url,
    ...d.params.filter((p) => p.enabled).flatMap((p) => [p.key, p.value]),
    ...d.headers.filter((h) => h.enabled).flatMap((h) => [h.key, h.value]),
    ...(d.body.type === "json" ? [d.body.json] : []),
    ...(d.body.type === "raw" ? [d.body.raw] : []),
    ...(d.body.type === "form"
      ? d.body.form.filter((f) => f.enabled).flatMap((f) => [f.key, f.value])
      : []),
    ...(d.body.type === "formdata"
      ? d.body.formData
          .filter((f) => f.enabled)
          .flatMap((f) => [f.key, f.kind === "text" ? f.text : ""])
      : []),
    auth.token,
    auth.username,
    auth.password,
    auth.apiKeyName ?? "",
    auth.apiKeyValue ?? "",
  ];
}

const effectiveAuth = (d: EndpointDraft, ctx: VariableContext) =>
  d.authorization.type === "inherit" ? ctx.workspaceAuth : d.authorization;

/** Variables the request uses that the active environment doesn't define. */
export function unresolvedVariables(
  d: EndpointDraft,
  ctx: VariableContext,
): string[] {
  const missing = new Set<string>();
  for (const text of draftTexts(d, effectiveAuth(d, ctx))) {
    for (const name of variableNames(text)) {
      if (!Object.hasOwn(ctx.variables, name)) missing.add(name);
    }
  }
  return [...missing];
}

/**
 * A copy of the draft with variables substituted and "inherit" auth replaced
 * by the workspace's auth: exactly what will be sent.
 */
export function resolveDraft(
  d: EndpointDraft,
  ctx: VariableContext,
): EndpointDraft {
  const vars = ctx.variables;
  const out = clone(d);
  // The query string is rebuilt from params later; resolve only the base here.
  out.url = resolveText(d.url, vars);
  out.params = resolveRows(d.params, vars);
  out.headers = resolveRows(d.headers, vars);
  out.authorization = resolveAuth(effectiveAuth(d, ctx), vars);
  out.body.json = resolveText(d.body.json, vars);
  out.body.raw = resolveText(d.body.raw, vars);
  out.body.form = resolveRows(d.body.form, vars);
  out.body.formData = d.body.formData.map((r) => ({
    ...r,
    key: resolveText(r.key, vars),
    text: resolveText(r.text, vars),
  }));
  return out;
}
