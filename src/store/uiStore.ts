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

export type EdgeRoutingStyle = "orthogonal" | "straight";

const EDGE_ROUTING_STORAGE_KEY = "modelya-edge-routing";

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
  edgeRoutingStyle: EdgeRoutingStyle;
  setThemePreference: (preference: ThemePreference) => void;
  setSystemTheme: (systemTheme: ResolvedTheme) => void;
  setActiveView: (view: WorkspaceView) => void;
  toggleInspector: () => void;
  setEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
}

const initialPreference = getStoredThemePreference();
const initialResolved = resolveTheme(initialPreference, getSystemTheme());

export const useUiStore = create<UiState>((set) => ({
  themePreference: initialPreference,
  resolvedTheme: initialResolved,
  activeView: "mcd",
  inspectorOpen: true,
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
  setEdgeRoutingStyle: (edgeRoutingStyle) => {
    persistEdgeRouting(edgeRoutingStyle);
    set({ edgeRoutingStyle });
  },
}));
