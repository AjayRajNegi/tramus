"use client";

import { CheckIcon, CodeIcon, CopyIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toCurl, toFetch } from "@/lib/request/curl";
import { prepareRequest } from "@/lib/request/prepare";
import { resolveDraft, variableContext } from "@/lib/request/variables";
import type { EndpointDraft } from "@/lib/store/w/tab.store.types";
import type { Workspace } from "@/lib/store/w/types";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { label: "cURL", render: toCurl, value: "curl" },
  { label: "fetch", render: toFetch, value: "fetch" },
] as const;

type Props = { draft: EndpointDraft; workspace: Workspace };

export function CodeSnippetDialog({ draft, workspace }: Props) {
  const [open, setOpen] = React.useState(false);
  const [language, setLanguage] =
    React.useState<(typeof LANGUAGES)[number]["value"]>("curl");
  const [copied, setCopied] = React.useState(false);

  const snippet = React.useMemo(() => {
    if (!open) return "";
    try {
      const prepared = prepareRequest(
        resolveDraft(draft, variableContext(workspace)),
      );
      const lang = LANGUAGES.find((l) => l.value === language) ?? LANGUAGES[0];
      return lang.render(prepared);
    } catch {
      return null;
    }
  }, [open, draft, workspace, language]);

  const copy = async () => {
    if (!snippet) return;
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <Button
            aria-label="Show code snippet"
            className="py-4"
            size="icon"
            title="Code snippet"
            variant="outline"
          >
            <CodeIcon className="size-4" />
          </Button>
        }
      />
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Code snippet</DialogTitle>
          <DialogDescription>
            Variables are filled in from the active environment. Secrets appear
            in plain text.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-1">
          {LANGUAGES.map((l) => (
            <button
              aria-pressed={language === l.value}
              className={cn(
                "rounded px-2.5 py-1 font-medium text-xs",
                language === l.value
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              key={l.value}
              onClick={() => setLanguage(l.value)}
              type="button"
            >
              {l.label}
            </button>
          ))}
          <Button
            className="ml-auto"
            disabled={!snippet}
            onClick={copy}
            size="sm"
            variant="outline"
          >
            {copied ? (
              <CheckIcon className="size-3.5" />
            ) : (
              <CopyIcon className="size-3.5" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <pre className="max-h-[50svh] overflow-auto rounded-md border bg-muted p-3 font-mono text-xs">
          {snippet ?? (
            <span className="text-destructive">
              The URL isn't valid yet, so there's nothing to show.
            </span>
          )}
        </pre>
      </DialogContent>
    </Dialog>
  );
}
