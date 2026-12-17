"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { settleConfirm, useConfirmStore } from "@/lib/ui/confirm";

/** Renders prompts opened with confirmAction(). Mount once. */
export function ConfirmHost() {
  const open = useConfirmStore((s) => s.request);
  const defaultRef = useRef<HTMLButtonElement>(null);
  // Keep showing the last prompt while the dialog animates closed.
  const last = useRef(open);
  if (open) last.current = open;
  const request = open ?? last.current;
  const actions = request?.actions ?? [];

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) settleConfirm(null);
      }}
      open={open !== null}
    >
      <DialogContent
        className="sm:max-w-[400px]"
        initialFocus={defaultRef}
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle>{request?.title}</DialogTitle>
          {request?.description && (
            <DialogDescription className="break-words">
              {request.description}
            </DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => settleConfirm(null)} variant="outline">
            Cancel
          </Button>
          {actions.map((action, i) => (
            <Button
              key={action.id}
              onClick={() => settleConfirm(action.id)}
              ref={i === actions.length - 1 ? defaultRef : undefined}
              variant={action.variant ?? "default"}
            >
              {action.label}
            </Button>
          ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
