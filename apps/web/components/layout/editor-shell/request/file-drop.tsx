"use client";

import { cn } from "cn";
import { UploadIcon } from "lucide-react";
import * as React from "react";

type FileDropProps = {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  compact?: boolean;
  hint?: string;
};

export function FileDrop({
  onFiles,
  multiple = false,
  disabled = false,
  compact = false,
  hint,
}: FileDropProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);

  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };

  return (
    <>
      <button
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-md border border-dashed text-muted-foreground transition-colors",
          "hover:border-foreground/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "px-2 py-1 text-xs" : "flex-col px-4 py-8 text-sm",
          over && "border-primary bg-primary/5 text-foreground",
          disabled && "pointer-events-none opacity-50",
        )}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragLeave={() => setOver(false)}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setOver(true);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files);
        }}
        type="button"
      >
        <UploadIcon className={compact ? "size-3.5" : "size-5"} />
        <span>
          {compact
            ? multiple
              ? "Choose or drop files"
              : "Choose or drop a file"
            : multiple
              ? "Drop files here, or click to choose"
              : "Drop a file here, or click to choose"}
        </span>
        {hint && !compact && <span className="text-xs">{hint}</span>}
      </button>
      <input
        className="hidden"
        multiple={multiple}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />
    </>
  );
}
