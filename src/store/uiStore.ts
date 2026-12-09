import { create } from "zustand";
import type { WorkspaceView } from "@/core";

export type ThemeMode = "light" | "dark";

interface UiState {
  theme: ThemeMode;
  activeView: WorkspaceView;
  inspectorOpen: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveView: (view: WorkspaceView) => void;
  toggleInspector: () => void;
}

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }
  const stored = window.localStorage.getItem("modelya-theme");
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export const useUiStore = create<UiState>((set) => ({
  theme: getInitialTheme(),
  activeView: "mcd",
  inspectorOpen: true,
  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("modelya-theme", theme);
    }
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        window.localStorage.setItem("modelya-theme", next);
      }
      return { theme: next };
    }),
  setActiveView: (activeView) => set({ activeView }),
  toggleInspector: () =>
    set((state) => ({ inspectorOpen: !state.inspectorOpen })),
}));
