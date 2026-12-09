import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { useUiStore } from "./store/uiStore";

describe("App (socle Modelya)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useUiStore.setState({
      theme: "light",
      activeView: "mcd",
      inspectorOpen: true,
    });
  });

  afterEach(() => {
    cleanup();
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

  it("bascule le thème clair/sombre et l'inspecteur", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Passer au thème sombre" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    expect(screen.getByLabelText("Inspecteur")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Afficher ou masquer l'inspecteur" }),
    );
    expect(screen.queryByLabelText("Inspecteur")).not.toBeInTheDocument();
  });
});
