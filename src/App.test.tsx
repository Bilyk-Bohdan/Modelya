import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { createEcommerceExampleProject } from "./core";
import { THEME_STORAGE_KEY } from "./lib/theme";
import { useProjectStore } from "./store/projectStore";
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
    addListener: (cb) =>
      listeners.add(cb as (event: MediaQueryListEvent) => void),
    removeListener: (cb) =>
      listeners.delete(cb as (event: MediaQueryListEvent) => void),
    addEventListener: (
      _type: string,
      cb: EventListenerOrEventListenerObject,
    ) => {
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

describe("App (Modelya — MCD visuel + MLD/SQL + Thème)", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    delete document.documentElement.dataset.theme;
    useUiStore.setState({
      themePreference: "system",
      resolvedTheme: "light",
      locale: "fr",
      autoCheckUpdates: true,
      defaultSqlDialect: "postgresql",
      settingsOpen: false,
      activeView: "mcd",
      inspectorOpen: true,
      edgeRoutingStyle: "orthogonal",
    });
    const initialProject = createEcommerceExampleProject();
    useProjectStore.setState({
      tabs: [
        {
          tabId: "tab_initial",
          project: initialProject,
          filePath: null,
          isDirty: false,
          past: [],
          future: [],
          selection: null,
          selectedMldTableId: null,
        },
      ],
      activeTabId: "tab_initial",
      showWelcome: false,
      lastAutosavedAt: null,
      project: initialProject,
      filePath: null,
      isDirty: false,
      sqlDialect: "postgresql",
      quoteAllIdentifiers: false,
      selection: null,
      selectedMldTableId: null,
      past: [],
      future: [],
    });
  });

  afterEach(() => {
    cleanup();
    window.matchMedia = originalMatchMedia;
  });

  it("affiche la barre d'en-tête, les outils MCD et la validation Merise", () => {
    render(<App />);

    expect(screen.getByText("Modelya")).toBeInTheDocument();
    expect(screen.getByText("Sans limite d'entités")).toBeInTheDocument();
    expect(screen.getByRole("toolbar", { name: "Outils MCD" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Orthogonaux" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Droits" }));
    expect(screen.getByRole("button", { name: "Droits" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Validation Merise")).toBeInTheDocument();
  });

  it("permet de créer et renommer une entité dans le MCD et la retrouve en temps réel en SQL", () => {
    render(<App />);

    // Ajouter une entité depuis la barre d'outils MCD
    fireEvent.click(screen.getByRole("button", { name: "Entité" }));

    // L'inspecteur bascule sur l'édition de la nouvelle entité avec les libellés complets
    const nameInput = screen.getByLabelText("Nom de l'entité");
    fireEvent.change(nameInput, { target: { value: "FactureClient" } });
    expect(screen.getAllByRole("button", { name: "Clé primaire" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Non nul" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Unique" }).length).toBeGreaterThan(0);

    // Le menu contextuel flottant sur l'entité sélectionnée permet d'ajouter directement un attribut
    const entityToolbar = screen.getByRole("toolbar", {
      name: "Actions pour FactureClient",
    });
    expect(entityToolbar).toBeInTheDocument();
    fireEvent.click(entityToolbar.querySelector("button")!);
    fireEvent.change(screen.getByLabelText("Nom du nouvel attribut"), {
      target: { value: "referenceExterne" },
    });
    // Activer Unique dans le formulaire flottant et valider
    const uniqueBtns = screen.getAllByRole("button", { name: "Unique" });
    fireEvent.click(uniqueBtns[0]);
    fireEvent.click(screen.getByRole("button", { name: /Ajouter l'attribut/i }));

    // Basculer sur l'onglet SQL -> la nouvelle table facture_client et son attribut unique apparaissent immédiatement
    fireEvent.click(screen.getByRole("button", { name: "SQL" }));
    const output = screen.getByTestId("sql-output");
    expect(output.textContent).toContain("CREATE TABLE facture_client");
    expect(output.textContent).toContain("reference_externe VARCHAR(100) NOT NULL UNIQUE");

    // Passage au dialecte SQLite et stratégie single_table
    fireEvent.click(screen.getByRole("button", { name: "SQLite" }));
    expect(output.textContent).toContain("PRAGMA foreign_keys = ON;");

    fireEvent.change(screen.getByLabelText("Stratégie d'héritage"), {
      target: { value: "single_table" },
    });
    expect(output.textContent).not.toContain("CREATE TABLE client_particulier");
    expect(output.textContent).toContain("type_client");
  });

  it("ouvre la recherche rapide (Cmd/Ctrl+K) et sélectionne une entité", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Rechercher/i }));
    const searchInput = screen.getByPlaceholderText(
      /Rechercher une entité, un attribut/i,
    );
    fireEvent.change(searchInput, { target: { value: "Entrepot" } });
    fireEvent.keyDown(searchInput, { key: "Enter" });

    expect(screen.getByLabelText("Nom de l'entité")).toHaveValue("Entrepot");
  });

  it("affiche la vue MLD interactive, permet de renommer une table, d'ajouter un index et met à jour le SQL", () => {
    render(<App />);

    // Basculer sur l'onglet MLD
    fireEvent.click(screen.getByRole("button", { name: "MLD" }));
    expect(
      screen.getByRole("toolbar", { name: "Outils MLD" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Inspecteur MLD")).toBeInTheDocument();

    // Le schéma relationnel textuel (table (pk, ..., #fk)) est affiché automatiquement
    const relationalText = screen.getByTestId("mld-relational-text");
    expect(relationalText.textContent).toContain("commande (");
    expect(relationalText.textContent).toContain("#client_id");

    // Sélectionner la table "commande" depuis le répertoire MLD
    fireEvent.click(screen.getByRole("button", { name: "Table commande" }));

    // Personnaliser son nom SQL et ajouter un index UNIQUE
    fireEvent.change(screen.getByLabelText("Nom SQL personnalisé"), {
      target: { value: "commandes_clients" },
    });
    expect(screen.getByTestId("mld-relational-text").textContent).toContain(
      "commandes_clients (",
    );
    fireEvent.click(screen.getByRole("button", { name: "Index" }));

    // Vérifier immédiatement dans la vue SQL via le raccourci "Voir SQL"
    fireEvent.click(screen.getByRole("button", { name: "Voir SQL" }));
    const output = screen.getByTestId("sql-output");
    expect(output.textContent).toContain("CREATE TABLE commandes_clients");
    expect(output.textContent).toContain("idx_commandes_clients_");
  });

  it("ouvre l'écran d'accueil, charge un modèle d'exemple dans un nouvel onglet et ouvre le menu Exporter", () => {
    render(<App />);

    // Ouvrir l'écran d'accueil et charger le modèle Université / IUT
    fireEvent.click(screen.getByRole("button", { name: "Écran d'accueil" }));
    expect(
      screen.getByRole("region", { name: "Écran d'accueil Modelya" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText("Université / IUT"));
    // Un 2e onglet est ouvert et actif avec le modèle Université
    expect(screen.getByLabelText("Nom du projet")).toHaveValue(
      "Gestion Universitaire / IUT",
    );
    expect(screen.getAllByRole("tab")).toHaveLength(2);

    // Ouvrir le menu Exporter et vérifier les 4 formats (SVG, PNG, PDF, SQL)
    fireEvent.click(screen.getByRole("button", { name: /Exporter/i }));
    expect(
      screen.getByRole("menuitem", { name: /Image vectorielle \(\.svg\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /Image haute résolution \(\.png\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /Document PDF/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /Script SQL \(\.sql\)/i }),
    ).toBeInTheDocument();
  });

  it("gère la fenêtre Paramètres (thème 3 modes, langue FR/EN, dialecte SQL) et l'inspecteur", () => {
    const media = createControllableMatchMedia(false);
    window.matchMedia = media.mock;

    render(<App />);

    // Ouvrir les Paramètres via le bouton engrenage de la barre supérieure
    fireEvent.click(screen.getByRole("button", { name: "Paramètres" }));
    expect(screen.getByRole("dialog", { name: "Paramètres" })).toBeInTheDocument();

    const lightBtn = screen.getByRole("button", { name: "Clair" });
    const darkBtn = screen.getByRole("button", { name: "Sombre" });
    const systemBtn = screen.getByRole("button", { name: "Système" });

    expect(systemBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    fireEvent.click(darkBtn);
    expect(darkBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    fireEvent.click(systemBtn);
    act(() => {
      media.trigger(true);
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Basculer la langue en Anglais -> toute l'interface passe en anglais
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByText("Unlimited entities")).toBeInTheDocument();

    // Changer le dialecte SQL par défaut vers MySQL
    fireEvent.click(screen.getByRole("button", { name: "MySQL" }));
    expect(useProjectStore.getState().sqlDialect).toBe("mysql");

    // Revenir en Français et fermer les Paramètres
    fireEvent.click(screen.getByRole("button", { name: "Français" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Fermer les paramètres" }),
    );
    expect(screen.queryByRole("dialog", { name: "Paramètres" })).not.toBeInTheDocument();

    expect(screen.getByLabelText("Inspecteur")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Afficher ou masquer l'inspecteur" }),
    );
    expect(screen.queryByLabelText("Inspecteur")).not.toBeInTheDocument();
  });

  it("permet de créer une contrainte logique, une zone visuelle, de changer la couleur d'une entité et de dupliquer (⌘D)", () => {
    render(<App />);

    // 1. Créer une contrainte logique depuis la barre d'outils
    fireEvent.click(screen.getByRole("button", { name: "Logique" }));
    expect(screen.getByText("Contrainte logique")).toBeInTheDocument();
    const orButtons = screen.getAllByRole("button", { name: "OR" });
    fireEvent.click(orButtons[orButtons.length - 1]);
    expect(
      useProjectStore.getState().project.mcd.constraints?.[0].operator,
    ).toBe("OR");

    // 2. Créer une zone visuelle depuis la barre d'outils
    fireEvent.click(screen.getByRole("button", { name: "Zone" }));
    expect(screen.getByLabelText("Nom de la zone")).toBeInTheDocument();

    // 3. Créer une entité, lui appliquer la couleur Émeraude et la dupliquer via ⌘D
    const beforeCount = useProjectStore.getState().project.mcd.entities.length;
    fireEvent.click(screen.getByRole("button", { name: "Entité" }));
    const emeraldBtns = screen.getAllByRole("button", {
      name: "Couleur Émeraude",
    });
    fireEvent.click(emeraldBtns[emeraldBtns.length - 1]);
    expect(
      useProjectStore.getState().project.mcd.entities.at(-1)?.color,
    ).toBe("emerald");

    fireEvent.keyDown(window, { key: "d", metaKey: true });
    expect(useProjectStore.getState().project.mcd.entities.length).toBe(
      beforeCount + 2,
    );
  });

  it("masque Ouvrir, Enregistrer et Exporter dans la barre d'en-tête sur macOS Tauri (déportés dans la barre de menus système)", () => {
    const originalPlatform = Object.getOwnPropertyDescriptor(
      navigator,
      "platform",
    );
    const win = window as unknown as Record<string, unknown>;
    win.__TAURI_INTERNALS__ = {};
    Object.defineProperty(navigator, "platform", {
      value: "MacIntel",
      configurable: true,
    });

    try {
      render(<App />);
      expect(
        screen.queryByRole("button", { name: "Ouvrir un fichier .modelya" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Enregistrer le projet" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Exporter/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Paramètres" }),
      ).not.toBeInTheDocument();
    } finally {
      delete win.__TAURI_INTERNALS__;
      if (originalPlatform) {
        Object.defineProperty(navigator, "platform", originalPlatform);
      }
    }
  });
});
