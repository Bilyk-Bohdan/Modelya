import { create } from "zustand";
import type { WorkspaceView } from "@/core";
import {
  getStoredThemePreference,
  getSystemTheme,
  persistThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

export type { ResolvedTheme, ThemePreference };

interface UiState {
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  activeView: WorkspaceView;
  inspectorOpen: boolean;
  setThemePreference: (preference: ThemePreference) => void;
  setSystemTheme: (systemTheme: ResolvedTheme) => void;
  setActiveView: (view: WorkspaceView) => void;
  toggleInspector: () => void;
}

const initialPreference = getStoredThemePreference();
const initialResolved = resolveTheme(initialPreference, getSystemTheme());

export const useUiStore = create<UiState>((set) => ({
  themePreference: initialPreference,
  resolvedTheme: initialResolved,
  activeView: "mcd",
  inspectorOpen: true,
  setThemePreference: (themePreference) => {
    persistThemePreference(themePreference);
    set({
      themePreference,
      resolvedTheme: resolveTheme(themePreference),
    });
  },
  setSystemTheme: (systemTheme) =>
    set((state) => ({
      resolvedTheme: resolveTheme(state.themePreference, systemTheme),
    })),
  setActiveView: (activeView) => set({ activeView }),
  toggleInspector: () =>
    set((state) => ({ inspectorOpen: !state.inspectorOpen })),
}));
