import { useEffect, useMemo } from "react";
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
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Code2,
  Database,
  FilePlus2,
  Infinity as InfinityIcon,
  Layers,
  Monitor,
  Moon,
  PanelRight,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  MODELYA_SCHEMA_VERSION,
  transformMcdToMld,
  validateMcd,
  type WorkspaceView,
} from "@/core";
import { SqlView } from "@/components/SqlView";
import { isTauri } from "@/lib/platform";
import {
  applyThemeToDocument,
  subscribeToSystemTheme,
  syncNativeWindowTheme,
  type ThemePreference,
} from "@/lib/theme";
import { useProjectStore } from "@/store/projectStore";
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

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { id: "light", label: "Thème clair", icon: Sun },
  { id: "dark", label: "Thème sombre", icon: Moon },
  { id: "system", label: "Thème système", icon: Monitor },
];

const INITIAL_NODES: Node[] = [];
const INITIAL_EDGES: Edge[] = [];

export default function App() {
  const {
    themePreference,
    resolvedTheme,
    activeView,
    inspectorOpen,
    setThemePreference,
    setSystemTheme,
    setActiveView,
    toggleInspector,
  } = useUiStore();

  const { project, loadExampleProject, loadEmptyProject } = useProjectStore();

  const diagnostics = useMemo(() => validateMcd(project.mcd), [project.mcd]);
  const mld = useMemo(
    () => transformMcdToMld(project.mcd, project.mldOptions),
    [project.mcd, project.mldOptions],
  );

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    void syncNativeWindowTheme(themePreference);
  }, [themePreference]);

  useEffect(() => {
    return subscribeToSystemTheme(setSystemTheme);
  }, [setSystemTheme]);

  const desktopMode = isTauri();
  const activeTabMeta = VIEW_TABS.find((tab) => tab.id === activeView)!;
  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warningCount = diagnostics.filter(
    (d) => d.severity === "warning",
  ).length;

  return (
    <div className="flex h-screen w-screen flex-col bg-canvas text-foreground">
      {/* Barre supérieure */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-border-subtle bg-surface px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground shadow-surface">
            M
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Modelya
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
              <InfinityIcon className="h-3 w-3" />
              Sans limite d&apos;entités
            </span>
          </div>
        </div>

        {/* Sélecteur d'onglets MCD / MLD / SQL */}
        <nav
          aria-label="Vues du schéma"
          className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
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
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                  isActive
                    ? "border border-border-subtle bg-active text-foreground shadow-surface"
                    : "border border-transparent text-secondary hover:text-foreground"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${isActive ? "text-accent" : "text-muted"}`}
                />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Actions droite */}
        <div className="flex items-center gap-2">
          <span className="hidden rounded-md border border-border-subtle bg-subtle px-2 py-1 text-[11px] text-muted sm:inline-block">
            {desktopMode ? "Desktop (Tauri)" : "Mode Web"}
          </span>

          {/* Sélecteur de thème 3 modes (Clair / Sombre / Système) */}
          <div
            role="group"
            aria-label="Thème de l'interface"
            className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = themePreference === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setThemePreference(option.id)}
                  aria-label={option.label}
                  aria-pressed={isSelected}
                  title={option.label}
                  className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    isSelected
                      ? "border border-border-subtle bg-active text-foreground shadow-surface"
                      : "border border-transparent text-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleInspector}
            aria-label="Afficher ou masquer l'inspecteur"
            aria-pressed={inspectorOpen}
            title="Inspecteur"
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
              inspectorOpen
                ? "border-border bg-active text-foreground shadow-surface"
                : "border-border-subtle text-secondary hover:bg-hover hover:text-foreground"
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Zone principale */}
      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1 bg-canvas">
          {activeView === "sql" ? (
            <SqlView mld={mld} diagnostics={diagnostics} />
          ) : (
            <div className="relative h-full w-full">
              <ReactFlow
                nodes={INITIAL_NODES}
                edges={INITIAL_EDGES}
                className={resolvedTheme}
                onlyRenderVisibleElements
                fitView
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={20}
                  size={1.25}
                />
                <Controls />
                <MiniMap pannable zoomable />
              </ReactFlow>

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="pointer-events-auto max-w-md rounded-xl border border-border bg-elevated/92 p-6 text-center shadow-float backdrop-blur-md">
                  <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
                    {activeTabMeta.label} — {activeTabMeta.description}
                  </p>
                  <h1 className="mt-2 text-lg font-semibold text-foreground">
                    {project.name}
                  </h1>
                  <p className="mt-2 text-xs leading-relaxed text-secondary">
                    {activeView === "mcd" ? (
                      <>
                        {project.mcd.entities.length} entité
                        {project.mcd.entities.length > 1 ? "s" : ""},{" "}
                        {project.mcd.associations.length} association
                        {project.mcd.associations.length > 1 ? "s" : ""} et{" "}
                        {project.mcd.inheritances.length} héritage
                        {project.mcd.inheritances.length > 1 ? "s" : ""} (format{" "}
                        <code className="rounded border border-border-subtle bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                          .modelya
                        </code>{" "}
                        v{MODELYA_SCHEMA_VERSION}). L&apos;éditeur visuel sur
                        canvas arrive au Jalon 3.
                      </>
                    ) : (
                      <>
                        {mld.tables.length} table
                        {mld.tables.length > 1 ? "s" : ""} dérivée
                        {mld.tables.length > 1 ? "s" : ""} en temps réel depuis
                        le MCD. Ouvrez l&apos;onglet{" "}
                        <button
                          type="button"
                          onClick={() => setActiveView("sql")}
                          className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
                        >
                          SQL
                        </button>{" "}
                        pour inspecter le DDL généré.
                      </>
                    )}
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
            className="flex w-72 shrink-0 flex-col border-l border-border-subtle bg-surface p-4"
          >
            <h2 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
              Inspecteur
            </h2>

            {/* Projet actif */}
            <div className="mt-3 rounded-lg border border-border-subtle bg-subtle p-3">
              <p className="text-xs font-semibold text-foreground">
                {project.name}
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">Entités</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.entities.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">Assocs</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.associations.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">Héritages</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.inheritances.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">Tables MLD</dt>
                  <dd className="font-medium text-accent">
                    {mld.tables.length}
                  </dd>
                </div>
              </dl>

              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={loadExampleProject}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-hover"
                >
                  <Sparkles className="h-3 w-3 text-accent" />
                  Exemple
                </button>
                <button
                  type="button"
                  onClick={loadEmptyProject}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
                >
                  <FilePlus2 className="h-3 w-3" />
                  Vide
                </button>
              </div>
            </div>

            {/* Validation Merise en direct */}
            <div className="mt-4 flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  Validation Merise
                </h3>
                {errorCount === 0 && warningCount === 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-merise-fk">
                    <CheckCircle2 className="h-3 w-3" />
                    OK
                  </span>
                ) : (
                  <span className="text-[11px] text-muted">
                    {errorCount} err · {warningCount} avert
                  </span>
                )}
              </div>

              <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                {diagnostics.length === 0 ? (
                  <p className="text-xs leading-relaxed text-secondary">
                    Aucun problème détecté sur le modèle conceptuel.
                  </p>
                ) : (
                  diagnostics.map((diag) => (
                    <div
                      key={diag.id}
                      className="flex items-start gap-2 rounded-lg border border-border-subtle bg-subtle p-2 text-[11px] leading-snug"
                    >
                      {diag.severity === "error" ? (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-merise-error" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-merise-warning" />
                      )}
                      <span className="text-secondary">{diag.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-muted">
              <span>
                Vue :{" "}
                <strong className="font-medium text-foreground">
                  {activeTabMeta.label}
                </strong>
              </span>
              <span className="capitalize">
                {resolvedTheme === "dark" ? "Sombre" : "Clair"}
              </span>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
