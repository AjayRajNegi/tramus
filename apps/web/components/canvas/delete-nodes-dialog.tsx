"use client";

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

export type DeleteRequest = {
  count: number;
  /** Names of other scenarios whose history contains a deleted node. */
  affectedScenarios: string[];
};

export function DeleteNodesDialog({
  request,
  onAnswer,
}: {
  request: DeleteRequest | null;
  onAnswer: (confirmed: boolean) => void;
}) {
  const count = request?.count ?? 0;
  const affected = request?.affectedScenarios ?? [];
  const noun = count === 1 ? "this step" : `these ${count} steps`;

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onAnswer(false);
      }}
      open={request !== null}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {noun}?</DialogTitle>
          <DialogDescription>
            This can't be undone. Later steps are reattached to the step before.
          </DialogDescription>
        </DialogHeader>

        {affected.length > 0 && (
          <p className="text-sm">
            Also changes the history of{" "}
            <span className="font-medium">{affected.join(", ")}</span>, which{" "}
            {affected.length === 1 ? "was" : "were"} forked from {noun}.
          </p>
        )}

        <DialogFooter>
          <DialogClose
            render={
              <Button type="button" variant="outline">
                Cancel
              </Button>
            }
          />
          <Button
            autoFocus
            onClick={() => onAnswer(true)}
            type="button"
            variant="destructive"
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
