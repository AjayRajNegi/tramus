import { useMemo } from "react";
import type { Environment } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { environmentVariables, type Variables } from "./variables";

/** The active workspace's active environment, if any. */
export function useActiveEnvironment(): Environment | undefined {
  return useWorkspaceStore((s) => {
    const w = s.workspaces[s.activeWorkspaceId];
    return w?.activeEnvironmentId
      ? w.environments?.[w.activeEnvironmentId]
      : undefined;
  });
}

/** Enabled variables of the active environment, as a name → value map. */
export function useActiveVariables(): Variables {
  const env = useActiveEnvironment();
  return useMemo(() => environmentVariables(env), [env]);
}
