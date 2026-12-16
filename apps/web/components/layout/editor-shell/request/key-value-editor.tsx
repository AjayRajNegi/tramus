"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import * as React from "react";
import { Textarea } from "@/components/ui/textarea";
import { HEADER_NAMES } from "@/lib/request/header-suggestions";
import {
  formatKeyValueLines,
  type ParsedLine,
  parseKeyValueLines,
} from "@/lib/request/key-value-text";
import type { KeyValue } from "@/lib/store/w/tab.store.types";
import { cn } from "@/lib/utils";
import { KeyValueRow, kvGrid } from "./key-value-row";

export type { KeyValue };

type KeyValueEditorProps = {
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  readOnly?: boolean;
  className?: string;
  headerSuggestions?: boolean;
  showDescription?: boolean;
  variables?: boolean;
};

export const createKeyValue = (patch: Partial<KeyValue> = {}): KeyValue => ({
  enabled: true,
  id: crypto.randomUUID(),
  key: "",
  value: "",
  ...patch,
});

/** Reuse ids and descriptions by position so React keys stay stable. */
const linesToRows = (lines: ParsedLine[], previous: KeyValue[]): KeyValue[] =>
  lines.map((l, i) => ({
    ...l,
    description: previous[i]?.description,
    id: previous[i]?.id ?? crypto.randomUUID(),
  }));

/* -------------------------------- editor -------------------------------- */

export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
  readOnly = false,
  className,
  headerSuggestions = false,
  showDescription = true,
  variables = true,
}: KeyValueEditorProps) {
  const [ghostId, setGhostId] = React.useState(() => crypto.randomUUID());
  const [bulkText, setBulkText] = React.useState<string | null>(null);
  const keyListId = React.useId();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const updateRow = (id: string, patch: Partial<KeyValue>) => {
    if (id === ghostId) {
      onChange([...rows, createKeyValue({ id, ...patch })]);
      setGhostId(crypto.randomUUID());
      return;
    }
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => onChange(rows.filter((r) => r.id !== id));

  /** Multi-line paste: the first line fills this row, the rest follow it. */
  const pasteLines = (id: string, lines: ParsedLine[]) => {
    const [first, ...rest] = lines;
    const extra = rest.map((l) => createKeyValue(l));
    if (id === ghostId) {
      onChange([...rows, createKeyValue({ ...first, id }), ...extra]);
      setGhostId(crypto.randomUUID());
      return;
    }
    const i = rows.findIndex((r) => r.id === id);
    const next = [...rows];
    next.splice(i, 1, { ...rows[i], ...first }, ...extra);
    onChange(next);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = rows.findIndex((r) => r.id === active.id);
    const to = rows.findIndex((r) => r.id === over.id);
    if (from !== -1 && to !== -1) onChange(arrayMove(rows, from, to));
  };

  const bulk = bulkText !== null;
  const visibleRows: KeyValue[] = readOnly
    ? rows
    : [...rows, { enabled: true, id: ghostId, key: "", value: "" }];

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border border-accent/30 text-sm",
        className,
      )}
    >
      <div
        className={cn(
          bulk ? "flex" : kvGrid(showDescription),
          "items-center border-border border-b bg-muted font-medium text-muted-foreground text-xs",
        )}
      >
        {bulk ? (
          <div className="flex-1 px-3 py-1.5">
            One per line as <code className="font-mono">key: value</code>. Start
            a line with <code className="font-mono">{"//"}</code> to disable it.
          </div>
        ) : (
          <>
            <div />
            <div className="px-3 py-1.5">{keyPlaceholder}</div>
            <div className="px-3 py-1.5">{valuePlaceholder}</div>
            {showDescription && <div className="px-3 py-1.5">Description</div>}
          </>
        )}
        {!readOnly && (
          <button
            className="justify-self-center whitespace-nowrap px-2 py-1.5 text-[11px] hover:text-foreground"
            onClick={() => setBulkText(bulk ? null : formatKeyValueLines(rows))}
            title={bulk ? "Back to the table" : "Edit as text"}
            type="button"
          >
            {bulk ? "Table" : "Bulk"}
          </button>
        )}
      </div>

      {bulk ? (
        <Textarea
          aria-label={`${keyPlaceholder}s as text`}
          autoFocus
          className="min-h-40 rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0"
          onChange={(e) => {
            setBulkText(e.target.value);
            onChange(linesToRows(parseKeyValueLines(e.target.value), rows));
          }}
          placeholder={"Content-Type: application/json\n// X-Debug: true"}
          spellCheck={false}
          value={bulkText}
        />
      ) : (
        <DndContext
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          sensors={sensors}
        >
          <SortableContext
            items={rows.map((r) => r.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="divide-y divide-border">
              {visibleRows.map((row) => (
                <KeyValueRow
                  isGhost={!readOnly && row.id === ghostId}
                  key={row.id}
                  keyListId={headerSuggestions ? keyListId : undefined}
                  keyPlaceholder={keyPlaceholder}
                  onPasteLines={pasteLines}
                  onRemove={removeRow}
                  onUpdate={updateRow}
                  readOnly={readOnly}
                  row={row}
                  showDescription={showDescription}
                  suggestValues={headerSuggestions}
                  valuePlaceholder={valuePlaceholder}
                  variables={variables}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {headerSuggestions && (
        <datalist id={keyListId}>
          {HEADER_NAMES.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      )}
    </div>
  );
}
