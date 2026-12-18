"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ForkTarget = { nodeId: string; label: string };

/**
 * One dialog for the whole sidebar. `onFork` returns an error message to show,
 * or null when the scenario was created (the dialog then closes).
 */
export function ForkDialog({
  target,
  defaultName,
  onClose,
  onFork,
}: {
  target: ForkTarget | null;
  defaultName: string;
  onClose: () => void;
  onFork: (nodeId: string, name: string) => string | null;
}) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          onClose();
        }
      }}
      open={target !== null}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Fork from this node</DialogTitle>
          <DialogDescription>
            A new scenario will start from{" "}
            <span className="font-medium text-foreground">{target?.label}</span>
            , keeping everything before it.
          </DialogDescription>
        </DialogHeader>

        <form
          key={target?.nodeId}
          onSubmit={(e) => {
            e.preventDefault();
            if (!target) return;

            const name = String(
              new FormData(e.currentTarget).get("name") ?? "",
            ).trim();
            if (!name) {
              setError("Give the scenario a name.");
              return;
            }

            const failure = onFork(target.nodeId, name);
            if (failure) {
              setError(failure);
              return;
            }
            setError(null);
            onClose();
          }}
        >
          <FieldGroup className="mb-2">
            <Field data-invalid={error ? true : undefined}>
              <Label htmlFor={inputId}>Scenario name</Label>
              <Input
                aria-invalid={error ? true : undefined}
                autoFocus
                defaultValue={defaultName}
                id={inputId}
                name="name"
                onChange={() => error && setError(null)}
                required
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
          </FieldGroup>

          <DialogFooter>
            <DialogClose
              render={
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              }
            />
            <Button type="submit">Create scenario</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
