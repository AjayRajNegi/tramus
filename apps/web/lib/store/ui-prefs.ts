import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type ResponseLayout = "stacked" | "side";

/** Panel sizes in percent, keyed by panel id. */
export type PanelLayout = Record<string, number>;

/** View preferences that aren't part of a workspace. Kept in localStorage. */
type UiPrefs = {
  /** Response pane below the request, or beside it. */
  responseLayout: ResponseLayout;
  /** Show formatted (pretty) or exactly-as-received (raw) response bodies. */
  responseBodyView: "pretty" | "raw";
  responseWrap: boolean;
  /** Request/response split sizes, remembered per layout. */
  panelLayouts: Partial<Record<ResponseLayout, PanelLayout>>;
  set: (patch: Partial<Omit<UiPrefs, "set">>) => void;
};

export const useUiPrefs = create<UiPrefs>()(
  persist(
    (set) => ({
      panelLayouts: {},
      responseBodyView: "pretty",
      responseLayout: "stacked",
      responseWrap: true,
      set: (patch) => set(patch),
    }),
    {
      // Older saved prefs lack newer fields: fill them from the defaults.
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as Partial<UiPrefs>),
      }),
      name: "tramus-ui-prefs",
      partialize: ({ set: _set, ...prefs }) => prefs,
      // Load after mount (see useUiPrefsHydrated) so the server render and the
      // first client render agree.
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

/**
 * Load saved preferences after mount. Returns true once they're loaded, so
 * components that only read them on mount (panel sizes) can wait for them.
 */
export function useUiPrefsHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsubscribe = useUiPrefs.persist.onFinishHydration(() =>
      setHydrated(true),
    );
    if (useUiPrefs.persist.hasHydrated()) setHydrated(true);
    else void useUiPrefs.persist.rehydrate();
    return unsubscribe;
  }, []);
  return hydrated;
}

export function savePanelLayout(layout: ResponseLayout, sizes: PanelLayout) {
  const { panelLayouts, set } = useUiPrefs.getState();
  set({ panelLayouts: { ...panelLayouts, [layout]: sizes } });
}
