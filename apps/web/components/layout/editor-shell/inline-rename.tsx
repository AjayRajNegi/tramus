"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";

/**
 * A text input that replaces a label while renaming. Enter or blur commits,
 * Escape cancels. An empty name is treated as a cancel.
 */
export function InlineRename({
  value,
  onCommit,
  onCancel,
  className,
  label,
}: {
  value: string;
  onCommit: (next: string) => void;
  onCancel: () => void;
  className?: string;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const finish = (commit: boolean) => {
    if (done.current) return;
    done.current = true;
    const next = ref.current?.value.trim() ?? "";
    if (commit && next && next !== value) onCommit(next);
    else onCancel();
  };

  return (
    <input
      aria-label={label}
      className={cn(
        "h-6 min-w-0 rounded-sm border border-ring bg-background px-1 text-foreground text-xs outline-none",
        className,
      )}
      defaultValue={value}
      onBlur={() => finish(true)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          finish(false);
        }
      }}
      ref={ref}
      spellCheck={false}
    />
  );
}
