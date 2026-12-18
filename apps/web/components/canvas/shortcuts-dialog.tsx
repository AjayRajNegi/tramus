"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCanvasUi } from "./canvas-ui-store";

const isMac = () =>
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

export function ShortcutsDialog() {
  const open = useCanvasUi((s) => s.helpOpen);
  const [mod, setMod] = useState("Ctrl");
  useEffect(() => setMod(isMac() ? "⌘" : "Ctrl"), []);

  const rows: [string, string][] = [
    ["Click", "Select a step and show its details"],
    ["Double-click", "Open the step in the editor"],
    ["Right-click", "Step actions: send, fork, set as latest, delete"],
    [`${mod} + click`, "Add to the selection"],
    ["Shift + drag", "Select several steps with a box"],
    ["Backspace / Delete", "Delete the selected steps or links"],
    ["Drag bottom dot → top dot", "Make one step follow another"],
    [
      "Drag an endpoint onto the canvas",
      "Add it there; drop on a step to follow it",
    ],
    ["Scroll / pinch", "Zoom"],
    ["Drag the background", "Pan"],
    ["?", "Show this list"],
  ];

  return (
    <Dialog
      onOpenChange={(next) => useCanvasUi.setState({ helpOpen: next })}
      open={open}
    >
      <DialogContent className="min-w-[650px] max-w-3xl">
        <DialogHeader>
          <DialogTitle>Canvas shortcuts</DialogTitle>
          <DialogDescription>
            Steps run top to bottom: each one follows the step above it.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-y-2 text-sm">
          {rows.map(([keys, what]) => (
            <div className="contents" key={keys}>
              <dt>
                <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
                  {keys}
                </kbd>
              </dt>
              <dd className="text-right text-muted-foreground">{what}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
