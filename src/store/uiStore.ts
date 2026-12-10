import { create } from "zustand";
import type { SqlDialect, WorkspaceView } from "@/core";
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
export type Locale = "fr" | "en" | "uk";

export const EDGE_ROUTING_STORAGE_KEY = "modelya-edge-routing";
export const LOCALE_STORAGE_KEY = "modelya-locale";
export const AUTO_UPDATES_STORAGE_KEY = "modelya-auto-updates";
export const DEFAULT_SQL_DIALECT_STORAGE_KEY = "modelya-default-sql-dialect";

function getStoredEdgeRouting(): EdgeRoutingStyle {
  if (typeof window === "undefined") return "orthogonal";
  try {
    const stored = window.localStorage.getItem(EDGE_ROUTING_STORAGE_KEY);
    return stored === "straight" ? "straight" : "orthogonal";
  } catch {
    return "orthogonal";
  }
}

function getStoredLocale(): Locale {
  if (typeof window === "undefined") return "fr";
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === "en" || stored === "uk") return stored;
    return "fr";
  } catch {
    return "fr";
  }
}

function getStoredAutoUpdates(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem(AUTO_UPDATES_STORAGE_KEY);
    return stored === "false" ? false : true;
  } catch {
    return true;
  }
}

export function getStoredDefaultSqlDialect(): SqlDialect {
  if (typeof window === "undefined") return "postgresql";
  try {
    const stored = window.localStorage.getItem(DEFAULT_SQL_DIALECT_STORAGE_KEY);
    if (stored === "mysql" || stored === "sqlite" || stored === "postgresql") {
      return stored;
    }
    return "postgresql";
  } catch {
    return "postgresql";
  }
}

function safeSetItem(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

interface UiState {
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  locale: Locale;
  autoCheckUpdates: boolean;
  defaultSqlDialect: SqlDialect;
  settingsOpen: boolean;
  activeView: WorkspaceView;
  inspectorOpen: boolean;
  edgeRoutingStyle: EdgeRoutingStyle;
  setThemePreference: (preference: ThemePreference) => void;
  setSystemTheme: (systemTheme: ResolvedTheme) => void;
  setLocale: (locale: Locale) => void;
  setAutoCheckUpdates: (enabled: boolean) => void;
  setDefaultSqlDialect: (dialect: SqlDialect) => void;
  setSettingsOpen: (open: boolean) => void;
  setActiveView: (view: WorkspaceView) => void;
  toggleInspector: () => void;
  setEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
}

const initialPreference = getStoredThemePreference();
const initialResolved = resolveTheme(initialPreference, getSystemTheme());

export const useUiStore = create<UiState>((set) => ({
  themePreference: initialPreference,
  resolvedTheme: initialResolved,
  locale: getStoredLocale(),
  autoCheckUpdates: getStoredAutoUpdates(),
  defaultSqlDialect: getStoredDefaultSqlDialect(),
  settingsOpen: false,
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
  setLocale: (locale) => {
    safeSetItem(LOCALE_STORAGE_KEY, locale);
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
    set({ locale });
  },
  setAutoCheckUpdates: (autoCheckUpdates) => {
    safeSetItem(AUTO_UPDATES_STORAGE_KEY, String(autoCheckUpdates));
    set({ autoCheckUpdates });
  },
  setDefaultSqlDialect: (defaultSqlDialect) => {
    safeSetItem(DEFAULT_SQL_DIALECT_STORAGE_KEY, defaultSqlDialect);
    set({ defaultSqlDialect });
  },
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setActiveView: (activeView) => set({ activeView }),
  toggleInspector: () =>
    set((state) => ({ inspectorOpen: !state.inspectorOpen })),
  setEdgeRoutingStyle: (edgeRoutingStyle) => {
    safeSetItem(EDGE_ROUTING_STORAGE_KEY, edgeRoutingStyle);
    set({ edgeRoutingStyle });
  },
}));
