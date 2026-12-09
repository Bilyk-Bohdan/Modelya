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
export type EdgeRoutingStyle = "orthogonal" | "straight";

const MCD_STYLE_STORAGE_KEY = "modelya-mcd-style";
const EDGE_ROUTING_STORAGE_KEY = "modelya-edge-routing";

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

function getStoredEdgeRouting(): EdgeRoutingStyle {
  if (typeof window === "undefined") return "orthogonal";
  try {
    const stored = window.localStorage.getItem(EDGE_ROUTING_STORAGE_KEY);
    return stored === "straight" ? "straight" : "orthogonal";
  } catch {
    return "orthogonal";
  }
}

function persistEdgeRouting(routing: EdgeRoutingStyle): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EDGE_ROUTING_STORAGE_KEY, routing);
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
  edgeRoutingStyle: EdgeRoutingStyle;
  setThemePreference: (preference: ThemePreference) => void;
  setSystemTheme: (systemTheme: ResolvedTheme) => void;
  setActiveView: (view: WorkspaceView) => void;
  toggleInspector: () => void;
  setMcdAssociationStyle: (style: McdAssociationStyle) => void;
  toggleMcdAssociationStyle: () => void;
  setEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
}

const initialPreference = getStoredThemePreference();
const initialResolved = resolveTheme(initialPreference, getSystemTheme());

export const useUiStore = create<UiState>((set) => ({
  themePreference: initialPreference,
  resolvedTheme: initialResolved,
  activeView: "mcd",
  inspectorOpen: true,
  mcdAssociationStyle: getStoredMcdStyle(),
  edgeRoutingStyle: getStoredEdgeRouting(),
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
  setEdgeRoutingStyle: (edgeRoutingStyle) => {
    persistEdgeRouting(edgeRoutingStyle);
    set({ edgeRoutingStyle });
  },
}));
