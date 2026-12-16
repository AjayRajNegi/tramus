"use client";

import { cn } from "cn";
import * as React from "react";
import { Input } from "@/components/ui/input";
import { useActiveVariables } from "@/lib/request/use-variables";
import {
  resolveText,
  VARIABLE_PATTERN,
  type Variables,
} from "@/lib/request/variables";

type VariableInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "onChange"
> & {
  value: string;
  onChange: (value: string) => void;
  muted?: boolean;
  wrapperClassName?: string;
};

const OPEN_VARIABLE = /\{\{\s*([\w.-]*)$/;

const MIRRORED_STYLES = [
  "paddingLeft",
  "paddingRight",
  "borderLeftWidth",
  "borderRightWidth",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "letterSpacing",
  "textIndent",
] as const;

function Highlighted({ text, vars }: { text: string; vars: Variables }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(VARIABLE_PATTERN)) {
    const start = m.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    const known = Object.hasOwn(vars, m[1]);
    parts.push(
      <span
        className={cn(
          "rounded-sm",
          known
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            : "bg-red-500/10 text-red-600 dark:text-red-400",
        )}
        key={start}
      >
        {m[0]}
      </span>,
    );
    last = start + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

export function VariableInput({
  value,
  onChange,
  muted,
  className,
  wrapperClassName,
  onKeyDown,
  onBlur,
  title,
  ...props
}: VariableInputProps) {
  const vars = useActiveVariables();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const backdropRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const [query, setQuery] = React.useState<string | null>(null);
  const [active, setActive] = React.useState(0);

  const hasVariables = value.includes("{{");
  const names = Object.keys(vars);
  const options =
    query === null
      ? []
      : names
          .filter((n) => n.toLowerCase().includes(query.toLowerCase()))
          .sort(
            (a, b) =>
              Number(!a.toLowerCase().startsWith(query.toLowerCase())) -
              Number(!b.toLowerCase().startsWith(query.toLowerCase())),
          );
  const open = options.length > 0;

  React.useLayoutEffect(() => {
    const input = inputRef.current;
    const backdrop = backdropRef.current;
    if (!input || !backdrop || !hasVariables) return;
    const copy = () => {
      const cs = getComputedStyle(input);
      for (const key of MIRRORED_STYLES) backdrop.style[key] = cs[key];
      backdrop.scrollLeft = input.scrollLeft;
    };
    copy();
    const ro = new ResizeObserver(copy);
    ro.observe(input);
    return () => ro.disconnect();
  }, [hasVariables]);

  const syncScroll = () => {
    if (backdropRef.current && inputRef.current) {
      backdropRef.current.scrollLeft = inputRef.current.scrollLeft;
    }
  };

  const updateQuery = (el: HTMLInputElement) => {
    const before = el.value.slice(0, el.selectionStart ?? el.value.length);
    const match = OPEN_VARIABLE.exec(before);
    setQuery(match ? match[1] : null);
    setActive(0);
  };

  const choose = (name: string) => {
    const el = inputRef.current;
    if (!el) return;
    const caret = el.selectionStart ?? value.length;
    const before = value.slice(0, caret);
    const match = OPEN_VARIABLE.exec(before);
    if (!match) return;
    const start = caret - match[0].length;
    let after = value.slice(caret);
    if (after.startsWith("}}")) after = after.slice(2);
    const inserted = `{{${name}}}`;
    onChange(value.slice(0, start) + inserted + after);
    setQuery(null);
    const pos = start + inserted.length;
    requestAnimationFrame(() => {
      el.setSelectionRange(pos, pos);
      syncScroll();
    });
  };

  return (
    <div className={cn("relative min-w-0 flex-1", wrapperClassName)}>
      {hasVariables && (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre border-transparent",
            muted ? "text-muted-foreground" : "text-foreground",
          )}
          ref={backdropRef}
        >
          <Highlighted text={value} vars={vars} />
        </div>
      )}
      <Input
        {...props}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        aria-controls={open ? listId : undefined}
        aria-expanded={open}
        className={cn(
          className,
          hasVariables && "text-transparent caret-foreground",
        )}
        onBlur={(e) => {
          setQuery(null);
          onBlur?.(e);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          updateQuery(e.target);
          requestAnimationFrame(syncScroll);
        }}
        onClick={(e) => updateQuery(e.currentTarget)}
        onKeyDown={(e) => {
          if (open) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((i) => (i + step + options.length) % options.length);
              return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              choose(options[active]);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              setQuery(null);
              return;
            }
          }
          onKeyDown?.(e);
        }}
        onKeyUp={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            updateQuery(e.currentTarget);
          }
          syncScroll();
        }}
        onScroll={syncScroll}
        ref={inputRef}
        role="combobox"
        title={title ?? (hasVariables ? resolveText(value, vars) : undefined)}
        value={value}
      />
      {open && (
        <div
          className="absolute top-full left-0 z-50 mt-1 max-h-56 min-w-48 overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          id={listId}
          role="listbox"
        >
          {options.map((name, i) => (
            <div
              aria-selected={i === active}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-4 rounded-sm px-2 py-1 font-mono text-xs",
                i === active && "bg-accent text-accent-foreground",
              )}
              id={`${listId}-${i}`}
              key={name}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(name);
              }}
              onMouseEnter={() => setActive(i)}
              role="option"
              tabIndex={-1}
            >
              <span>{name}</span>
              <span className="max-w-40 truncate text-muted-foreground">
                {vars[name]}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
