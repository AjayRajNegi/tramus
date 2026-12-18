"use client";

import Link from "next/link";
import { ExtensionStatusIndicator } from "@/components/layout/bar/extension-status";
import { ModeToggle } from "@/components/layout/mode-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { selectActiveWorkspace } from "@/lib/store/w/selectors";
import type { Workspace } from "@/lib/store/w/types";
import { useWorkspaceHydrated } from "@/lib/store/w/use-hydrated";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";

/**
 * Top bar for the canvas. The shared TopBar reads names from route params,
 * which /canvas doesn't have; this one reads the local workspace instead.
 */
export function CanvasBar() {
  const hydrated = useWorkspaceHydrated();
  const ws = useWorkspaceStore(selectActiveWorkspace) as Workspace | undefined;
  const scenario = ws?.scenarios[ws.activeScenarioId];

  return (
    <nav className="flex h-[50px] w-full shrink-0 items-center justify-between border-border border-b bg-background px-4 text-foreground text-xs">
      <div className="flex min-w-0 items-center gap-5">
        <Link className="mr-5 underline underline-offset-2" href="/w">
          Tramus
        </Link>
        {hydrated && ws && (
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">
                <span className="text-xs">{ws.name}</span>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <span className="text-xs">{scenario?.name}</span>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="text-xs">Canvas</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}
      </div>
      <div className="flex items-center gap-4">
        <Link className="underline underline-offset-2" href="/editor">
          Editor
        </Link>
        <ExtensionStatusIndicator />
        <ModeToggle />
      </div>
    </nav>
  );
}
