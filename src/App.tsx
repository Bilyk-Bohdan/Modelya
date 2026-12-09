import { useEffect } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  Code2,
  Database,
  Infinity as InfinityIcon,
  Layers,
  Moon,
  PanelRight,
  Sun,
} from "lucide-react";
import { MODELYA_SCHEMA_VERSION, type WorkspaceView } from "@/core";
import { isTauri } from "@/lib/platform";
import { useUiStore } from "@/store/uiStore";

const VIEW_TABS: Array<{
  id: WorkspaceView;
  label: string;
  description: string;
  icon: typeof Layers;
}> = [
  {
    id: "mcd",
    label: "MCD",
    description: "Modèle Conceptuel de Données",
    icon: Layers,
  },
  {
    id: "mld",
    label: "MLD",
    description: "Modèle Logique de Données",
    icon: Database,
  },
  {
    id: "sql",
    label: "SQL",
    description: "Scripts PostgreSQL, MySQL, SQLite",
    icon: Code2,
  },
];

const INITIAL_NODES: Node[] = [];
const INITIAL_EDGES: Edge[] = [];

export default function App() {
  const {
    theme,
    activeView,
    inspectorOpen,
    toggleTheme,
    setActiveView,
    toggleInspector,
  } = useUiStore();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const desktopMode = isTauri();
  const activeTabMeta = VIEW_TABS.find((tab) => tab.id === activeView)!;

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Barre supérieure */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-sm">
            M
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-tight">
              Modelya
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
              <InfinityIcon className="h-3 w-3" />
              Sans limite d&apos;entités
            </span>
          </div>
        </div>

        {/* Sélecteur d'onglets MCD / MLD / SQL */}
        <nav
          aria-label="Vues du schéma"
          className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950"
        >
          {VIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeView;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                aria-pressed={isActive}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Actions droite */}
        <div className="flex items-center gap-2">
          <span className="hidden rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-500 sm:inline-block dark:border-slate-800 dark:text-slate-400">
            {desktopMode ? "Desktop (Tauri)" : "Mode Web"}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark"
                ? "Passer au thème clair"
                : "Passer au thème sombre"
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleInspector}
            aria-label="Afficher ou masquer l'inspecteur"
            aria-pressed={inspectorOpen}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
              inspectorOpen
                ? "border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Zone principale */}
      <div className="flex min-h-0 flex-1">
        <main className="relative flex-1">
          {activeView === "sql" ? (
            <section
              aria-label="Aperçu SQL"
              className="flex h-full flex-col items-center justify-center p-8 text-center"
            >
              <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <Code2 className="mx-auto mb-3 h-8 w-8 text-indigo-500" />
                <h1 className="text-base font-semibold">
                  Générateur SQL (PostgreSQL, MySQL, SQLite)
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Le moteur de transformation MCD → MLD → SQL sera branché ici au
                  Jalon 2.
                </p>
              </div>
            </section>
          ) : (
            <div className="relative h-full w-full">
              <ReactFlow
                nodes={INITIAL_NODES}
                edges={INITIAL_EDGES}
                className={theme}
                onlyRenderVisibleElements
                fitView
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={20}
                  size={1}
                />
                <Controls />
                <MiniMap pannable zoomable />
              </ReactFlow>

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="max-w-md rounded-xl border border-slate-200/90 bg-white/90 p-6 text-center shadow-sm backdrop-blur-sm dark:border-slate-800/90 dark:bg-slate-900/90">
                  <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
                    {activeTabMeta.label} — {activeTabMeta.description}
                  </p>
                  <h1 className="mt-2 text-lg font-semibold">
                    Espace de travail prêt
                  </h1>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Socle Tauri v2 + React Flow configuré (format{" "}
                    <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                      .modelya
                    </code>{" "}
                    v{MODELYA_SCHEMA_VERSION}).
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Panneau inspecteur latéral */}
        {inspectorOpen && (
          <aside
            aria-label="Inspecteur"
            className="flex w-72 shrink-0 flex-col border-l border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Inspecteur
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Sélectionnez une entité, une association ou un lien d&apos;héritage
              pour modifier ses attributs, types et cardinalités.
            </p>
            <div className="mt-auto border-t border-slate-200 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
              Vue active : <strong className="text-slate-600 dark:text-slate-300">{activeTabMeta.label}</strong>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
