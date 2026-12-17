"use client";

import { MAX_REQUEST_FILE_BYTES } from "@tramus/protocol";
import { FileIcon, Trash2, XIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatBytes, readFileValue, sizeError } from "@/lib/request/files";
import type { FormDataRow } from "@/lib/store/w/tab.store.types";
import { cn } from "@/lib/utils";
import { FileDrop } from "./file-drop";
import { VariableInput } from "./variable-input";

const GRID =
  "grid grid-cols-[2.5rem_minmax(0,1fr)_5.5rem_minmax(0,2fr)_2.75rem] divide-x divide-accent/30";
const cellInput =
  "h-full rounded-none border-0 bg-transparent px-3 py-1.5 shadow-none dark:bg-transparent focus-visible:ring-0 focus-visible:bg-muted/50";

const newRow = (id = crypto.randomUUID()): FormDataRow => ({
  enabled: true,
  files: [],
  id,
  key: "",
  kind: "text",
  text: "",
});

type Props = {
  rows: FormDataRow[];
  onChange: (rows: FormDataRow[]) => void;
  readOnly?: boolean;
  className?: string;
};

export function FormDataEditor({
  rows,
  onChange,
  readOnly = false,
  className,
}: Props) {
  const [ghostId, setGhostId] = React.useState(() => crypto.randomUUID());
  const [error, setError] = React.useState<string | null>(null);

  const totalSize = rows.reduce(
    (sum, r) => sum + r.files.reduce((s, f) => s + f.size, 0),
    0,
  );

  const commit = (row: FormDataRow, patch: Partial<FormDataRow>) => {
    const next = { ...row, ...patch };
    if (row.id === ghostId) {
      onChange([...rows, next]);
      setGhostId(crypto.randomUUID());
    } else {
      onChange(rows.map((r) => (r.id === row.id ? next : r)));
    }
  };

  const remove = (id: string) => onChange(rows.filter((r) => r.id !== id));

  const addFiles = async (row: FormDataRow, files: File[]) => {
    const incoming = files.reduce((s, f) => s + f.size, 0);
    const tooBig = sizeError(incoming, totalSize, MAX_REQUEST_FILE_BYTES);
    setError(tooBig);
    if (tooBig) return;
    const converted = await Promise.all(files.map(readFileValue));
    commit(row, { files: [...row.files, ...converted] });
  };

  const displayRows = readOnly ? rows : [...rows, newRow(ghostId)];

  return (
    <div className={cn("text-sm", className)}>
      <div
        className={cn(
          GRID,
          "border-accent/30 border-b bg-muted font-medium text-muted-foreground text-xs",
        )}
      >
        <span />
        <span className="px-3 py-1.5">Key</span>
        <span className="px-3 py-1.5">Type</span>
        <span className="px-3 py-1.5">Value</span>
        <span />
      </div>

      {displayRows.map((row) => {
        const isGhost = row.id === ghostId;
        const muted = !row.enabled;
        return (
          <div
            className={cn(GRID, "group border-accent/30 border-b")}
            key={row.id}
          >
            <div className="flex items-center justify-center">
              {!isGhost && (
                <Checkbox
                  aria-label={`${row.enabled ? "Disable" : "Enable"} ${row.key || "field"}`}
                  checked={row.enabled}
                  disabled={readOnly}
                  onCheckedChange={(checked) =>
                    commit(row, { enabled: checked === true })
                  }
                />
              )}
            </div>

            <VariableInput
              aria-label="Key"
              autoComplete="off"
              className={cn(cellInput, muted && "text-muted-foreground")}
              muted={muted}
              onChange={(key) => commit(row, { key })}
              placeholder="Key"
              readOnly={readOnly}
              spellCheck={false}
              value={row.key}
              wrapperClassName="h-full"
            />

            <div className="flex items-center px-2">
              <select
                aria-label="Field type"
                className="w-full rounded bg-transparent py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={readOnly}
                onChange={(e) =>
                  commit(row, { kind: e.target.value as FormDataRow["kind"] })
                }
                value={row.kind}
              >
                <option value="text">Text</option>
                <option value="file">File</option>
              </select>
            </div>

            {row.kind === "text" ? (
              <VariableInput
                aria-label="Value"
                autoComplete="off"
                className={cn(cellInput, muted && "text-muted-foreground")}
                muted={muted}
                onChange={(text) => commit(row, { text })}
                placeholder="Value"
                readOnly={readOnly}
                spellCheck={false}
                value={row.text}
                wrapperClassName="h-full"
              />
            ) : (
              <div className="space-y-1 p-1.5">
                {row.files.map((f, i) => (
                  <div
                    className="flex items-center gap-2 rounded bg-muted/40 px-2 py-1"
                    key={`${f.name}-${i}`}
                  >
                    <FileIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-mono text-xs">
                      {f.name}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {formatBytes(f.size)}
                    </span>
                    {!readOnly && (
                      <button
                        aria-label={`Remove ${f.name}`}
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          commit(row, {
                            files: row.files.filter((_, j) => j !== i),
                          })
                        }
                        type="button"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {!readOnly && (
                  <FileDrop
                    compact
                    multiple
                    onFiles={(files) => addFiles(row, files)}
                  />
                )}
              </div>
            )}

            <div className="flex items-center justify-center">
              {!readOnly && !isGhost && (
                <Button
                  aria-label={`Delete ${row.key || "field"}`}
                  className="size-7 text-muted-foreground hover:text-destructive md:opacity-30 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                  onClick={() => remove(row.id)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </div>
        );
      })}

      {error && (
        <p className="px-3 py-1.5 text-destructive text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
