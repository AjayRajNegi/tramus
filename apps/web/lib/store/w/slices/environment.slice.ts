import { clone } from "../helpers";
import type { EnvironmentSlice, SliceCreator } from "../types";

export const MAX_ENVIRONMENTS = 20;

export const createEnvironmentSlice: SliceCreator<EnvironmentSlice> = (
  set,
) => ({
  createEnvironment: (wsId, name) => {
    const result: { id: string | null } = { id: null };
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      if (Object.keys(w.environments).length >= MAX_ENVIRONMENTS) return;
      const id = crypto.randomUUID();
      w.environments[id] = { createdAt: Date.now(), id, name, variables: [] };
      w.activeEnvironmentId ??= id;
      result.id = id;
    });
    return result.id;
  },

  deleteEnvironment: (wsId, id) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w?.environments[id]) return;
      delete w.environments[id];
      if (w.activeEnvironmentId === id) w.activeEnvironmentId = null;
    }),

  renameEnvironment: (wsId, id, name) =>
    set((s) => {
      const env = s.workspaces[wsId]?.environments[id];
      if (env) env.name = name;
    }),

  setActiveEnvironment: (wsId, id) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (!w) return;
      w.activeEnvironmentId = id && w.environments[id] ? id : null;
    }),

  setEnvironmentVariables: (wsId, id, variables) =>
    set((s) => {
      const env = s.workspaces[wsId]?.environments[id];
      if (env) env.variables = clone(variables);
    }),

  setWorkspaceAuthorization: (wsId, authorization) =>
    set((s) => {
      const w = s.workspaces[wsId];
      if (w) w.authorization = clone(authorization);
    }),
});
