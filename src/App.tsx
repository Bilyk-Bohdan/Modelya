import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Code2,
  Database,
  FolderOpen,
  Home,
  Infinity as InfinityIcon,
  Layers,
  Monitor,
  Moon,
  PanelRight,
  Save,
  Sun,
} from "lucide-react";
import {
  transformMcdToMld,
  validateMcd,
  type MldTable,
  type Position,
  type ProjectTemplateMeta,
  type WorkspaceView,
} from "@/core";
import { ExportMenu } from "@/components/ExportMenu";
import { Inspector } from "@/components/Inspector";
import { McdCanvas } from "@/components/mcd/McdCanvas";
import { MldCanvas } from "@/components/mld/MldCanvas";
import { SqlView } from "@/components/SqlView";
import { TabBar } from "@/components/TabBar";
import { WelcomeScreen } from "@/components/WelcomeScreen";
import {
  exportDiagramAsPdf,
  exportDiagramAsPng,
  exportDiagramAsSvg,
  exportProjectAsSql,
} from "@/lib/exportDiagram";
import { openModelyaFile, saveModelyaProject } from "@/lib/fileService";
import {
  applyThemeToDocument,
  subscribeToSystemTheme,
  syncNativeWindowTheme,
  type ThemePreference,
} from "@/lib/theme";
import {
  useProjectStore,
  type EditorSelection,
} from "@/store/projectStore";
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

export default function App() {
  const {
    themePreference,
    resolvedTheme,
    activeView,
    inspectorOpen,
    mcdAssociationStyle,
    edgeRoutingStyle,
    setThemePreference,
    setSystemTheme,
    setActiveView,
    toggleInspector,
  } = useUiStore();

  const {
    tabs,
    activeTabId,
    showWelcome,
    lastAutosavedAt,
    project,
    filePath,
    isDirty,
    sqlDialect,
    quoteAllIdentifiers,
    setShowWelcome,
    openTabWithProject,
    createNewTab,
    switchTab,
    closeTab,
    markActiveTabSaved,
    setSelection,
    setSelectedMldTableId,
  } = useProjectStore();

  const [mcdFocusRequest, setMcdFocusRequest] = useState<{
    position: Position;
    nonce: number;
  } | null>(null);
  const [mldFocusRequest, setMldFocusRequest] = useState<{
    position: Position;
    nonce: number;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    isError?: boolean;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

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

  const handleOpenFile = useCallback(async () => {
    try {
      const result = await openModelyaFile();
      if (!result) return;
      if (!result.ok) {
        showToast(result.error, true);
        return;
      }
      openTabWithProject(result.project, result.filePath);
      showToast(`Ouvert : ${result.fileName}`);
    } catch {
      showToast("Erreur lors de l'ouverture du fichier .modelya.", true);
    }
  }, [openTabWithProject, showToast]);

  const handleSave = useCallback(
    async (forceSaveAs = false) => {
      try {
        const res = await saveModelyaProject(project, filePath, forceSaveAs);
        if (res.saved) {
          markActiveTabSaved(res.filePath);
          showToast(
            forceSaveAs
              ? "Fichier .modelya enregistré."
              : "Projet enregistré.",
          );
        }
      } catch {
        showToast("Impossible d'enregistrer le fichier .modelya.", true);
      }
    },
    [project, filePath, markActiveTabSaved, showToast],
  );

  const handleExportSvg = useCallback(async () => {
    try {
      const ok = await exportDiagramAsSvg({
        project,
        mld,
        view: activeView,
        theme: resolvedTheme,
        associationStyle: mcdAssociationStyle,
        edgeRouting: edgeRoutingStyle,
      });
      if (ok) showToast("Export SVG terminé.");
    } catch {
      showToast("Erreur lors de l'export SVG.", true);
    }
  }, [
    project,
    mld,
    activeView,
    resolvedTheme,
    mcdAssociationStyle,
    edgeRoutingStyle,
    showToast,
  ]);

  const handleExportPng = useCallback(async () => {
    try {
      const ok = await exportDiagramAsPng({
        project,
        mld,
        view: activeView,
        theme: resolvedTheme,
        associationStyle: mcdAssociationStyle,
        edgeRouting: edgeRoutingStyle,
      });
      if (ok) showToast("Export PNG (2x) terminé.");
    } catch {
      showToast("Erreur lors de l'export PNG.", true);
    }
  }, [
    project,
    mld,
    activeView,
    resolvedTheme,
    mcdAssociationStyle,
    edgeRoutingStyle,
    showToast,
  ]);

  const handleExportPdf = useCallback(() => {
    const ok = exportDiagramAsPdf({
      project,
      mld,
      view: activeView,
      theme: resolvedTheme,
      associationStyle: mcdAssociationStyle,
      edgeRouting: edgeRoutingStyle,
    });
    if (!ok) {
      showToast(
        "Autorisez l'ouverture de fenêtre pour imprimer en PDF.",
        true,
      );
    }
  }, [
    project,
    mld,
    activeView,
    resolvedTheme,
    mcdAssociationStyle,
    edgeRoutingStyle,
    showToast,
  ]);

  const handleExportSql = useCallback(async () => {
    try {
      const ok = await exportProjectAsSql({
        project,
        mld,
        dialect: sqlDialect,
        quoteAllIdentifiers,
      });
      if (ok) showToast(`Script SQL (${sqlDialect}) exporté.`);
    } catch {
      showToast("Erreur lors de l'export SQL.", true);
    }
  }, [project, mld, sqlDialect, quoteAllIdentifiers, showToast]);

  // Global file keyboard shortcuts: Cmd/Ctrl+S, Cmd/Ctrl+Shift+S, Cmd/Ctrl+O, Cmd/Ctrl+N
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      const key = event.key.toLowerCase();

      if (key === "s") {
        event.preventDefault();
        void handleSave(event.shiftKey);
      } else if (key === "o") {
        event.preventDefault();
        void handleOpenFile();
      } else if (key === "n") {
        event.preventDefault();
        createNewTab();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave, handleOpenFile, createNewTab]);

  const handleFocusNode = useCallback(
    (target: EditorSelection, position: Position) => {
      setSelection(target);
      setShowWelcome(false);
      setActiveView("mcd");
      setMcdFocusRequest({ position, nonce: Date.now() });
    },
    [setSelection, setShowWelcome, setActiveView],
  );

  const handleFocusMldTable = useCallback(
    (table: MldTable) => {
      setSelectedMldTableId(table.id);
      setShowWelcome(false);
      setActiveView("mld");
      setMldFocusRequest({ position: table.position, nonce: Date.now() });
    },
    [setSelectedMldTableId, setShowWelcome, setActiveView],
  );

  const handleSelectTemplate = useCallback(
    (template: ProjectTemplateMeta) => {
      openTabWithProject(template.create(), null);
      setActiveView("mcd");
    },
    [openTabWithProject, setActiveView],
  );

  const activeTabMeta = VIEW_TABS.find((tab) => tab.id === activeView)!;

  return (
    <div className="flex h-screen w-screen flex-col bg-canvas text-foreground">
      {/* Barre supérieure */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface px-3.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowWelcome(!showWelcome)}
            aria-label="Accueil et modèles"
            aria-pressed={showWelcome}
            title="Écran d'accueil & modèles"
            className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
              showWelcome
                ? "bg-accent text-accent-foreground shadow-surface"
                : "bg-accent text-accent-foreground shadow-surface hover:bg-accent-hover"
            }`}
          >
            M
          </button>

          <div className="hidden items-center gap-2 lg:flex">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Modelya
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
              <InfinityIcon className="h-3 w-3" />
              Sans limite d&apos;entités
            </span>
          </div>

          <span
            className="hidden h-5 w-px bg-border-subtle sm:inline-block"
            aria-hidden="true"
          />

          {/* Actions fichiers rapides */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowWelcome(!showWelcome)}
              aria-label="Écran d'accueil"
              title="Accueil & modèles"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                showWelcome
                  ? "border-border bg-active text-foreground shadow-surface"
                  : "border-transparent text-secondary hover:bg-hover hover:text-foreground"
              }`}
            >
              <Home className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => void handleOpenFile()}
              aria-label="Ouvrir un fichier .modelya"
              title="Ouvrir .modelya (⌘O / Ctrl+O)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Ouvrir</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSave(false)}
              aria-label="Enregistrer le projet"
              title="Enregistrer .modelya (⌘S / Ctrl+S)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Enregistrer</span>
              {isDirty && (
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              )}
            </button>
          </div>
        </div>

        {/* Sélecteur d'onglets MCD / MLD / SQL */}
        <nav
          aria-label="Vues du schéma"
          className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
        >
          {VIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = !showWelcome && tab.id === activeView;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setShowWelcome(false);
                  setActiveView(tab.id);
                }}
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
          <ExportMenu
            onExportSvg={() => void handleExportSvg()}
            onExportPng={() => void handleExportPng()}
            onExportPdf={handleExportPdf}
            onExportSql={() => void handleExportSql()}
            onSaveAs={() => void handleSave(true)}
          />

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

      {/* Barre d'onglets multi-fichiers */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId}
        showWelcome={showWelcome}
        lastAutosavedAt={lastAutosavedAt}
        onSelectTab={switchTab}
        onCloseTab={closeTab}
        onNewTab={() => createNewTab()}
      />

      {/* Zone principale */}
      <div className="relative flex min-h-0 flex-1">
        {showWelcome ? (
          <WelcomeScreen
            hasOpenTabs={tabs.length > 0}
            onNewBlank={() => {
              createNewTab();
              setActiveView("mcd");
            }}
            onOpenFile={() => void handleOpenFile()}
            onSelectTemplate={handleSelectTemplate}
            onResume={() => setShowWelcome(false)}
          />
        ) : (
          <>
            <main className="relative min-w-0 flex-1 bg-canvas">
              {activeView === "mcd" ? (
                <McdCanvas
                  key={`mcd:${activeTabId}`}
                  resolvedTheme={resolvedTheme}
                  diagnostics={diagnostics}
                  focusRequest={mcdFocusRequest}
                />
              ) : activeView === "mld" ? (
                <MldCanvas
                  key={`mld:${activeTabId}`}
                  mld={mld}
                  resolvedTheme={resolvedTheme}
                  focusRequest={mldFocusRequest}
                  onOpenSql={() => setActiveView("sql")}
                  onOpenMcd={() => setActiveView("mcd")}
                />
              ) : (
                <SqlView mld={mld} diagnostics={diagnostics} />
              )}
            </main>

            {/* Panneau inspecteur latéral */}
            {inspectorOpen && (
              <Inspector
                activeView={activeView}
                activeViewLabel={activeTabMeta.label}
                resolvedTheme={resolvedTheme}
                mld={mld}
                diagnostics={diagnostics}
                onFocusNode={handleFocusNode}
                onFocusMldTable={handleFocusMldTable}
              />
            )}
          </>
        )}

        {/* Toast de notification discret */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-float ${
              toast.isError
                ? "border-merise-error/40 bg-elevated text-merise-error"
                : "border-border bg-elevated text-foreground"
            }`}
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
}
