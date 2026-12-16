"use client";

import { AlertTriangleIcon } from "lucide-react";
import * as React from "react";
import type { Authorization, AuthType } from "@/lib/store/w/tab.store.types";
import { cn } from "@/lib/utils";
import { VariableInput } from "./variable-input";

export const createAuthorization = (
  patch: Partial<Authorization> = {},
): Authorization => ({
  password: "",
  token: "",
  type: "none",
  username: "",
  ...patch,
});

type AuthorizationEditorProps = {
  value: Authorization;
  onChange: (value: Authorization) => void;
  readOnly?: boolean;
  className?: string;
  allowInherit?: boolean;
  inherited?: Authorization;
  overriddenHeader?: string | null;
  onEditInherited?: () => void;
};

const AUTH_LABELS: Record<AuthType, string> = {
  apikey: "API Key",
  basic: "Basic Auth",
  bearer: "Bearer Token",
  inherit: "Inherit",
  none: "None",
};

const GRID = "grid grid-cols-[8rem_1fr] divide-x divide-accent/30";
const fieldInput =
  "h-auto rounded-none border-0 bg-transparent px-3 py-1.5 font-mono text-[13px] shadow-none dark:bg-transparent focus-visible:bg-muted/30 focus-visible:ring-0";

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  secret?: boolean;
  readOnly?: boolean;
};

function Field({
  label,
  value,
  onChange,
  placeholder,
  secret = false,
  readOnly = false,
}: FieldProps) {
  const [revealed, setRevealed] = React.useState(false);
  const id = React.useId();
  const hidden = secret && !revealed;

  return (
    <div className={GRID}>
      <label
        className="flex items-center px-3 py-1.5 text-muted-foreground text-xs"
        htmlFor={id}
      >
        {label}
      </label>
      <div className="flex items-center">
        {hidden ? (
          <input
            autoComplete="off"
            className={cn(fieldInput, "w-full outline-none")}
            id={id}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            readOnly={readOnly}
            spellCheck={false}
            type="password"
            value={value}
          />
        ) : (
          <VariableInput
            autoComplete="off"
            className={fieldInput}
            id={id}
            onChange={onChange}
            placeholder={placeholder}
            readOnly={readOnly}
            spellCheck={false}
            value={value}
          />
        )}
        {secret && (
          <button
            className="mr-1.5 shrink-0 rounded px-2 py-1 text-muted-foreground text-xs hover:bg-muted hover:text-foreground"
            onClick={() => setRevealed((r) => !r)}
            type="button"
          >
            {revealed ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </div>
  );
}

function describeAuth(a: Authorization): string {
  switch (a.type) {
    case "bearer":
      return "Bearer token";
    case "basic":
      return `Basic auth${a.username ? ` as ${a.username}` : ""}`;
    case "apikey":
      return `API key "${a.apiKeyName || "(unnamed)"}" in the ${
        (a.apiKeyIn ?? "header") === "query" ? "query string" : "headers"
      }`;
    default:
      return "No auth";
  }
}

export function AuthorizationEditor({
  value,
  onChange,
  readOnly = false,
  className,
  allowInherit = true,
  inherited,
  overriddenHeader,
  onEditInherited,
}: AuthorizationEditorProps) {
  const set = (patch: Partial<Authorization>) =>
    onChange({ ...value, ...patch });

  const types: AuthType[] = [
    "none",
    ...(allowInherit ? (["inherit"] as const) : []),
    "bearer",
    "basic",
    "apikey",
  ];
  const apiKeyIn = value.apiKeyIn ?? "header";

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border border-accent/30 text-sm",
        className,
      )}
    >
      <div className="flex items-center gap-2 border-accent/30 border-b bg-muted/50 px-2 py-1.5">
        <div
          aria-label="Authorization type"
          className="flex flex-wrap gap-1"
          role="radiogroup"
        >
          {types.map((type) => {
            const active = value.type === type;
            return (
              <button
                aria-checked={active}
                className={cn(
                  "rounded px-2.5 py-1 font-medium text-xs transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
                disabled={readOnly && !active}
                key={type}
                onClick={() => set({ type })}
                role="radio"
                type="button"
              >
                {AUTH_LABELS[type]}
              </button>
            );
          })}
        </div>
      </div>

      {value.type === "none" && (
        <div className="px-3 py-10 text-center text-muted-foreground text-xs">
          This request does not use any authorization.
        </div>
      )}

      {value.type === "inherit" && (
        <div className="space-y-2 px-3 py-8 text-center text-xs">
          <p>
            Uses the workspace auth:{" "}
            <span className="font-medium">
              {inherited ? describeAuth(inherited) : "No auth"}
            </span>
          </p>
          {onEditInherited && (
            <button
              className="text-muted-foreground underline underline-offset-2 hover:text-foreground"
              onClick={onEditInherited}
              type="button"
            >
              Edit workspace auth
            </button>
          )}
        </div>
      )}

      {value.type === "bearer" && (
        <div className="divide-y divide-accent/30">
          <Field
            label="Token"
            onChange={(token) => set({ token })}
            placeholder="Paste your token or use {{token}}"
            readOnly={readOnly}
            secret
            value={value.token}
          />
        </div>
      )}

      {value.type === "basic" && (
        <div className="divide-y divide-accent/30">
          <Field
            label="Username"
            onChange={(username) => set({ username })}
            placeholder="Username"
            readOnly={readOnly}
            value={value.username}
          />
          <Field
            label="Password"
            onChange={(password) => set({ password })}
            placeholder="Password"
            readOnly={readOnly}
            secret
            value={value.password}
          />
        </div>
      )}

      {value.type === "apikey" && (
        <div className="divide-y divide-accent/30">
          <Field
            label="Key"
            onChange={(apiKeyName) => set({ apiKeyName })}
            placeholder="X-API-Key"
            readOnly={readOnly}
            value={value.apiKeyName ?? ""}
          />
          <Field
            label="Value"
            onChange={(apiKeyValue) => set({ apiKeyValue })}
            placeholder="Your API key"
            readOnly={readOnly}
            secret
            value={value.apiKeyValue ?? ""}
          />
          <div className={GRID}>
            <span className="flex items-center px-3 py-1.5 text-muted-foreground text-xs">
              Add to
            </span>
            <div
              aria-label="Add API key to"
              className="flex gap-1 px-2 py-1"
              role="radiogroup"
            >
              {(["header", "query"] as const).map((where) => (
                <button
                  aria-checked={apiKeyIn === where}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs",
                    apiKeyIn === where
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  disabled={readOnly}
                  key={where}
                  onClick={() => set({ apiKeyIn: where })}
                  role="radio"
                  type="button"
                >
                  {where === "header" ? "Header" : "Query params"}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {overriddenHeader && (
        <div className="flex items-center gap-1.5 border-accent/30 border-t bg-amber-500/10 px-3 py-1.5 text-amber-700 text-xs dark:text-amber-400">
          <AlertTriangleIcon className="size-3.5 shrink-0" />
          Replaces the <code className="font-mono">{overriddenHeader}</code>{" "}
          header set in the Headers tab.
        </div>
      )}

      {(value.type === "bearer" || value.type === "basic") && (
        <div className="border-accent/30 border-t bg-muted/30 px-3 py-1.5 text-muted-foreground text-xs">
          Sent as the{" "}
          <code className="font-mono text-foreground">Authorization</code>{" "}
          header
        </div>
      )}
    </div>
  );
}
