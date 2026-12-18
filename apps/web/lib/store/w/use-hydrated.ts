"use client";

import { useEffect, useState } from "react";
import { useWorkspaceStore } from "./workspace.store";

/**
 * True once saved workspaces have loaded from IndexedDB. Until then the store
 * holds a placeholder workspace, which would flash on screen.
 */
export function useWorkspaceHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsubscribe = useWorkspaceStore.persist.onFinishHydration(() =>
      setHydrated(true),
    );
    if (useWorkspaceStore.persist.hasHydrated()) setHydrated(true);
    return unsubscribe;
  }, []);
  return hydrated;
}
