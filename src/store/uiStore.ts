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

export type McdAssociationStyle = "clean" | "strict";

const MCD_STYLE_STORAGE_KEY = "modelya-mcd-style";

function getStoredMcdStyle(): McdAssociationStyle {
  if (typeof window === "undefined") return "clean";
  try {
    const stored = window.localStorage.getItem(MCD_STYLE_STORAGE_KEY);
    return stored === "strict" ? "strict" : "clean";
  } catch {
    return "clean";
  }
}

function persistMcdStyle(style: McdAssociationStyle): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MCD_STYLE_STORAGE_KEY, style);
  } catch {
    // Ignore storage errors
  }
}

interface UiState {
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  activeView: WorkspaceView;
  inspectorOpen: boolean;
  mcdAssociationStyle: McdAssociationStyle;
  setThemePreference: (preference: ThemePreference) => void;
  setSystemTheme: (systemTheme: ResolvedTheme) => void;
  setActiveView: (view: WorkspaceView) => void;
  toggleInspector: () => void;
  setMcdAssociationStyle: (style: McdAssociationStyle) => void;
  toggleMcdAssociationStyle: () => void;
}

const initialPreference = getStoredThemePreference();
const initialResolved = resolveTheme(initialPreference, getSystemTheme());

export const useUiStore = create<UiState>((set) => ({
  themePreference: initialPreference,
  resolvedTheme: initialResolved,
  activeView: "mcd",
  inspectorOpen: true,
  mcdAssociationStyle: getStoredMcdStyle(),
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
  setMcdAssociationStyle: (mcdAssociationStyle) => {
    persistMcdStyle(mcdAssociationStyle);
    set({ mcdAssociationStyle });
  },
  toggleMcdAssociationStyle: () =>
    set((state) => {
      const next: McdAssociationStyle =
        state.mcdAssociationStyle === "clean" ? "strict" : "clean";
      persistMcdStyle(next);
      return { mcdAssociationStyle: next };
    }),
}));
