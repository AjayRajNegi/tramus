"use client";

import { useEffect } from "react";
import {
  activeTabRef,
  closeActiveTab,
  openNewRequest,
  prettifyTabBody,
  saveTab,
  sendTab,
} from "@/lib/request/run-request";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";

/**
 * Editor-wide shortcuts:
 * ⌘/Ctrl+Enter send · ⌘/Ctrl+S save · ⌘/Ctrl+Shift+F prettify JSON body ·
 * ⌥/Alt+T new request tab · ⌥/Alt+W close tab.
 * (Browsers reserve ⌘T and ⌘W for their own tabs.)
 */
export function useEditorShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      // Match on e.code: with ⌥ held, macOS turns e.key into symbols (†, ∑).
      if (e.altKey && !mod && !e.shiftKey) {
        if (e.code === "KeyT") {
          e.preventDefault();
          const { activeWorkspaceId } = useWorkspaceStore.getState();
          openNewRequest(activeWorkspaceId);
        } else if (e.code === "KeyW") {
          e.preventDefault();
          closeActiveTab();
        }
        return;
      }
      if (!mod || e.altKey) return;

      const ref = activeTabRef();
      if (e.key === "Enter" && !e.shiftKey) {
        // Capture phase: runs before CodeMirror's own Mod-Enter binding.
        e.preventDefault();
        e.stopPropagation();
        if (ref && !e.repeat) void sendTab(ref.wsId, ref.tabId);
      } else if (e.code === "KeyS" && !e.shiftKey) {
        e.preventDefault();
        if (ref) saveTab(ref.wsId, ref.tabId);
      } else if (e.code === "KeyF" && e.shiftKey) {
        if (ref && prettifyTabBody(ref.wsId, ref.tabId)) e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);
}
