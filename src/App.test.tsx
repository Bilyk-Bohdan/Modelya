import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { THEME_STORAGE_KEY } from "./lib/theme";
import { useUiStore } from "./store/uiStore";

function createControllableMatchMedia(initialMatches = false) {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  const mock = vi.fn((query: string): MediaQueryList => ({
    get matches() {
      return matches;
    },
    media: query,
    onchange: null,
    addListener: (cb) => listeners.add(cb as (event: MediaQueryListEvent) => void),
    removeListener: (cb) =>
      listeners.delete(cb as (event: MediaQueryListEvent) => void),
    addEventListener: (_type: string, cb: EventListenerOrEventListenerObject) => {
      if (typeof cb === "function") {
        listeners.add(cb as (event: MediaQueryListEvent) => void);
      }
    },
    removeEventListener: (
      _type: string,
      cb: EventListenerOrEventListenerObject,
    ) => {
      if (typeof cb === "function") {
        listeners.delete(cb as (event: MediaQueryListEvent) => void);
      }
    },
    dispatchEvent: () => true,
  }));

  const trigger = (nextMatches: boolean) => {
    matches = nextMatches;
    const event = {
      matches: nextMatches,
      media: "(prefers-color-scheme: dark)",
    } as MediaQueryListEvent;
    listeners.forEach((listener) => listener(event));
  };

  return { mock, trigger };
}

describe("App (socle Modelya)", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    delete document.documentElement.dataset.theme;
    useUiStore.setState({
      themePreference: "system",
      resolvedTheme: "light",
      activeView: "mcd",
      inspectorOpen: true,
    });
  });

  afterEach(() => {
    cleanup();
    window.matchMedia = originalMatchMedia;
  });

  it("affiche la barre d'en-tête et les onglets MCD, MLD et SQL", () => {
    render(<App />);

    expect(screen.getByText("Modelya")).toBeInTheDocument();
    expect(screen.getByText("Sans limite d'entités")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "MCD" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "MLD" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "SQL" })).toBeInTheDocument();
  });

  it("bascule entre les vues MCD, MLD et SQL", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "SQL" }));
    expect(
      screen.getByText("Générateur SQL (PostgreSQL, MySQL, SQLite)"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "MLD" }));
    expect(
      screen.getByText("MLD — Modèle Logique de Données"),
    ).toBeInTheDocument();
  });

  it("gère le sélecteur de thème 3 modes (Clair / Sombre / Système) et l'inspecteur", () => {
    const media = createControllableMatchMedia(false);
    window.matchMedia = media.mock;

    render(<App />);

    const lightBtn = screen.getByRole("button", { name: "Thème clair" });
    const darkBtn = screen.getByRole("button", { name: "Thème sombre" });
    const systemBtn = screen.getByRole("button", { name: "Thème système" });

    expect(systemBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");

    // Passage en mode sombre explicite
    fireEvent.click(darkBtn);
    expect(darkBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    // Passage en mode clair explicite
    fireEvent.click(lightBtn);
    expect(lightBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    // Retour en mode système + changement OS en direct vers sombre
    fireEvent.click(systemBtn);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    act(() => {
      media.trigger(true);
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Bascule de l'inspecteur
    expect(screen.getByLabelText("Inspecteur")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Afficher ou masquer l'inspecteur" }),
    );
    expect(screen.queryByLabelText("Inspecteur")).not.toBeInTheDocument();
  });
});
