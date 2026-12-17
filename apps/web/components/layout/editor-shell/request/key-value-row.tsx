import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import { GripVerticalIcon, Trash2 } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { headerValueSuggestions } from "@/lib/request/header-suggestions";
import {
  type ParsedLine,
  parseKeyValueLines,
} from "@/lib/request/key-value-text";
import type { KeyValue } from "@/lib/store/w/tab.store.types";
import { VariableInput } from "./variable-input";

export const kvGrid = (withDescription: boolean) =>
  cn(
    "grid divide-x divide-accent/30",
    withDescription
      ? "grid-cols-[3.25rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem]"
      : "grid-cols-[3.25rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem]",
  );

const cellInput =
  "h-full rounded-none border-0 bg-transparent px-3 py-1.5 shadow-none dark:bg-transparent focus-visible:ring-0 focus-visible:bg-muted/50";

type KeyValueRowProps = {
  row: KeyValue;
  isGhost: boolean;
  readOnly: boolean;
  keyPlaceholder: string;
  valuePlaceholder: string;
  showDescription: boolean;
  variables: boolean;
  /** Datalist id for key suggestions. */
  keyListId?: string;
  /** Offer header values for the row's key. */
  suggestValues: boolean;
  onUpdate: (id: string, patch: Partial<KeyValue>) => void;
  onRemove: (id: string) => void;
  onPasteLines: (id: string, lines: ParsedLine[]) => void;
};

export function KeyValueRow({
  row,
  isGhost,
  readOnly,
  keyPlaceholder,
  valuePlaceholder,
  showDescription,
  variables,
  keyListId,
  suggestValues,
  onUpdate,
  onRemove,
  onPasteLines,
}: KeyValueRowProps) {
  const muted = !row.enabled;
  const valueListId = React.useId();
  const valueOptions = suggestValues ? headerValueSuggestions(row.key) : [];

  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ disabled: isGhost || readOnly, id: row.id });

  const focusValue = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.currentTarget
      .closest<HTMLElement>("[data-kv-row]")
      ?.querySelector<HTMLInputElement>("[data-kv-value]")
      ?.focus();
  };

  /**
   * Pasting several lines (or `Key: value` into an empty key) splits them into
   * rows instead of cramming everything into one cell.
   */
  const handleKeyPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    const multiLine = /\r?\n/.test(text.trim());
    const pair = !row.key && /^[^\s:=]+\s*[:=]/.test(text.trim());
    if (!multiLine && !pair) return;
    e.preventDefault();
    const lines = parseKeyValueLines(text);
    if (lines.length) onPasteLines(row.id, lines);
  };

  const KeyField = variables ? VariableInput : PlainInput;
  const ValueField = variables ? VariableInput : PlainInput;

  return (
    <div
      className={cn(
        kvGrid(showDescription),
        "group border-accent/30 border-b bg-background last:border-b-0",
        isDragging && "relative z-10 shadow-md",
      )}
      data-kv-row
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="flex items-center justify-center gap-0.5">
        {!isGhost && !readOnly ? (
          <button
            aria-label={`Reorder ${row.key || "row"}`}
            className="cursor-grab touch-none rounded text-muted-foreground opacity-40 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
          >
            <GripVerticalIcon className="size-3.5" />
          </button>
        ) : (
          <span className="w-3.5" />
        )}
        {!isGhost && (
          <Checkbox
            aria-label={`${row.enabled ? "Disable" : "Enable"} ${row.key || "row"}`}
            checked={row.enabled}
            disabled={readOnly}
            onCheckedChange={(checked) =>
              onUpdate(row.id, { enabled: checked === true })
            }
          />
        )}
      </div>

      <KeyField
        aria-label={keyPlaceholder}
        autoComplete="off"
        className={cn(cellInput, muted && "text-muted-foreground")}
        list={keyListId}
        muted={muted}
        onChange={(key) => onUpdate(row.id, { key })}
        onKeyDown={focusValue}
        onPaste={handleKeyPaste}
        placeholder={keyPlaceholder}
        readOnly={readOnly}
        spellCheck={false}
        value={row.key}
        wrapperClassName="h-full"
      />

      <ValueField
        aria-label={valuePlaceholder}
        autoComplete="off"
        className={cn(cellInput, muted && "text-muted-foreground")}
        data-kv-value
        list={valueOptions.length ? valueListId : undefined}
        muted={muted}
        onChange={(value) => onUpdate(row.id, { value })}
        placeholder={valuePlaceholder}
        readOnly={readOnly}
        spellCheck={false}
        value={row.value}
        wrapperClassName="h-full"
      />
      {valueOptions.length > 0 && (
        <datalist id={valueListId}>
          {valueOptions.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      )}

      {showDescription && (
        <Input
          aria-label="Description"
          autoComplete="off"
          className={cn(cellInput, "text-muted-foreground")}
          onChange={(e) => onUpdate(row.id, { description: e.target.value })}
          placeholder="Description"
          readOnly={readOnly}
          value={row.description ?? ""}
        />
      )}

      <div className="flex items-center justify-center">
        {!isGhost && !readOnly && (
          <Button
            aria-label={`Delete ${row.key || "row"}`}
            className="size-7 text-muted-foreground hover:text-destructive md:opacity-30 md:group-hover:opacity-100 md:focus-visible:opacity-100"
            onClick={() => onRemove(row.id)}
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
}

/** Same props as VariableInput, without variable support. */
function PlainInput({
  value,
  onChange,
  muted: _muted,
  wrapperClassName: _wrapperClassName,
  ...props
}: React.ComponentProps<typeof VariableInput>) {
  return (
    <Input
      {...props}
      onChange={(e) => onChange(e.target.value)}
      value={value}
    />
  );
}
