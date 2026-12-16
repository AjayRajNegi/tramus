import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** View preferences that aren't part of a workspace. Kept in localStorage. */
type UiPrefs = {
  /** Response pane below the request, or beside it. */
  responseLayout: "stacked" | "side";
  /** Show formatted (pretty) or exactly-as-received (raw) response bodies. */
  responseBodyView: "pretty" | "raw";
  responseWrap: boolean;
  set: (patch: Partial<Omit<UiPrefs, "set">>) => void;
};

export const useUiPrefs = create<UiPrefs>()(
  persist(
    (set) => ({
      responseBodyView: "pretty",
      responseLayout: "stacked",
      responseWrap: true,
      set: (patch) => set(patch),
    }),
    {
      name: "tramus-ui-prefs",
      partialize: ({ set: _set, ...prefs }) => prefs,
      // Load after mount (see hydrateUiPrefs) so the server render and the
      // first client render agree.
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

/** Call once in a client component to load saved preferences. */
export function hydrateUiPrefs() {
  void useUiPrefs.persist.rehydrate();
}
