import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpCircle,
  Code2,
  Database,
  FolderOpen,
  Home,
  Infinity as InfinityIcon,
  Layers,
  PanelRight,
  Save,
  Settings,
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
import { SettingsModal } from "@/components/SettingsModal";
import { SqlView } from "@/components/SqlView";
import { TabBar } from "@/components/TabBar";
import { UpdateModal } from "@/components/UpdateModal";
import { WelcomeScreen } from "@/components/WelcomeScreen";
import {
  exportDiagramAsPdf,
  exportDiagramAsPng,
  exportDiagramAsSvg,
  exportProjectAsSql,
  exportProjectForJmerise,
} from "@/lib/exportDiagram";
import {
  initTauriFileOpenListener,
  openModelyaFile,
  saveModelyaProject,
} from "@/lib/fileService";
import { useT } from "@/lib/i18n";
import {
  initNativeMenuListener,
  type NativeMenuAction,
} from "@/lib/nativeMenu";
import { isTauriMacOs } from "@/lib/platform";
import { checkForUpdates, type UpdateCheckResult } from "@/lib/updater";
import {
  applyThemeToDocument,
  subscribeToSystemTheme,
  syncNativeWindowTheme,
} from "@/lib/theme";
import {
  useProjectStore,
  type EditorSelection,
} from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";

const VIEW_TABS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof Layers;
}> = [
  { id: "mcd", label: "MCD", icon: Layers },
  { id: "mld", label: "MLD", icon: Database },
  { id: "sql", label: "SQL", icon: Code2 },
];

export default function App() {
  const { locale, tr } = useT();
  const {
    themePreference,
    resolvedTheme,
    autoCheckUpdates,
    settingsOpen,
    activeView,
    inspectorOpen,
    edgeRoutingStyle,
    setSystemTheme,
    setSettingsOpen,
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
    undo,
    redo,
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
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(
    null,
  );
  const usesNativeMacMenu = isTauriMacOs();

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
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    void syncNativeWindowTheme(themePreference);
  }, [themePreference]);

  useEffect(() => {
    return subscribeToSystemTheme(setSystemTheme);
  }, [setSystemTheme]);

  // Ouverture directe des fichiers .modelya double-cliqués dans Finder / Explorer (Tauri)
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let active = true;
    void initTauriFileOpenListener((result) => {
      if (!active) return;
      if (!result.ok) {
        showToast(result.error, true);
        return;
      }
      openTabWithProject(result.project, result.filePath);
      setActiveView("mcd");
      showToast(`${tr("Ouvert :", "Opened:")} ${result.fileName}`);
    }).then((unlisten) => {
      if (active) {
        cleanup = unlisten;
      } else {
        unlisten();
      }
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [openTabWithProject, setActiveView, showToast, tr]);

  const handleCheckUpdates = useCallback(async () => {
    setCheckingUpdates(true);
    const result = await checkForUpdates();
    setUpdateResult(result);
    setCheckingUpdates(false);
  }, []);

  // Vérification silencieuse des mises à jour au lancement (si activée dans Paramètres)
  useEffect(() => {
    if (import.meta.env.MODE === "test" || !autoCheckUpdates) return;
    const controller = new AbortController();
    void checkForUpdates({ signal: controller.signal }).then((res) => {
      if (!controller.signal.aborted && res.status !== "error") {
        setUpdateResult(res);
      }
    });
    return () => controller.abort();
  }, [autoCheckUpdates]);

  const handleOpenFile = useCallback(async () => {
    try {
      const result = await openModelyaFile();
      if (!result) return;
      if (!result.ok) {
        showToast(result.error, true);
        return;
      }
      openTabWithProject(result.project, result.filePath);
      showToast(`${tr("Ouvert :", "Opened:")} ${result.fileName}`);
    } catch {
      showToast(
        tr(
          "Erreur lors de l'ouverture du fichier .modelya.",
          "Failed to open the .modelya file.",
        ),
        true,
      );
    }
  }, [openTabWithProject, showToast, tr]);

  const handleSave = useCallback(
    async (forceSaveAs = false) => {
      try {
        const res = await saveModelyaProject(project, filePath, forceSaveAs);
        if (res.saved) {
          markActiveTabSaved(res.filePath);
          showToast(
            forceSaveAs
              ? tr("Fichier .modelya enregistré.", ".modelya file saved.")
              : tr("Projet enregistré.", "Project saved."),
          );
        }
      } catch {
        showToast(
          tr(
            "Impossible d'enregistrer le fichier .modelya.",
            "Unable to save the .modelya file.",
          ),
          true,
        );
      }
    },
    [project, filePath, markActiveTabSaved, showToast, tr],
  );

  const handleExportSvg = useCallback(async () => {
    try {
      const ok = await exportDiagramAsSvg({
        project,
        mld,
        view: activeView,
        theme: resolvedTheme,
        edgeRouting: edgeRoutingStyle,
      });
      if (ok) showToast(tr("Export SVG terminé.", "SVG export completed."));
    } catch {
      showToast(
        tr("Erreur lors de l'export SVG.", "Error while exporting SVG."),
        true,
      );
    }
  }, [project, mld, activeView, resolvedTheme, edgeRoutingStyle, showToast, tr]);

  const handleExportPng = useCallback(async () => {
    try {
      const ok = await exportDiagramAsPng({
        project,
        mld,
        view: activeView,
        theme: resolvedTheme,
        edgeRouting: edgeRoutingStyle,
      });
      if (ok)
        showToast(tr("Export PNG (2x) terminé.", "PNG (2x) export completed."));
    } catch {
      showToast(
        tr("Erreur lors de l'export PNG.", "Error while exporting PNG."),
        true,
      );
    }
  }, [project, mld, activeView, resolvedTheme, edgeRoutingStyle, showToast, tr]);

  const handleExportPdf = useCallback(async () => {
    try {
      const ok = await exportDiagramAsPdf({
        project,
        mld,
        view: activeView,
        theme: resolvedTheme,
        edgeRouting: edgeRoutingStyle,
      });
      if (ok) showToast(tr("Export PDF terminé.", "PDF export completed."));
    } catch {
      showToast(
        tr("Erreur lors de l'export PDF.", "Error while exporting PDF."),
        true,
      );
    }
  }, [project, mld, activeView, resolvedTheme, edgeRoutingStyle, showToast, tr]);

  const handleExportSql = useCallback(async () => {
    try {
      const ok = await exportProjectAsSql({
        project,
        mld,
        dialect: sqlDialect,
        quoteAllIdentifiers,
      });
      if (ok)
        showToast(
          tr(
            `Script SQL (${sqlDialect}) exporté.`,
            `SQL script (${sqlDialect}) exported.`,
          ),
        );
    } catch {
      showToast(
        tr("Erreur lors de l'export SQL.", "Error while exporting SQL."),
        true,
      );
    }
  }, [project, mld, sqlDialect, quoteAllIdentifiers, showToast, tr]);

  const handleExportJmerise = useCallback(async () => {
    try {
      const ok = await exportProjectForJmerise({ project, mld });
      if (ok) {
        showToast(
          tr(
            "Export JMerise prêt : dans JMerise, ouvrez Modélisation → MCD à partir d'un script MySQL.",
            "JMerise export ready: in JMerise, open Modélisation → MCD from a MySQL script.",
          ),
        );
      }
    } catch {
      showToast(
        tr(
          "Erreur lors de l'export pour JMerise.",
          "Error while exporting for JMerise.",
        ),
        true,
      );
    }
  }, [project, mld, showToast, tr]);

  const handleGlobalUndo = useCallback(() => {
    const activeEl = document.activeElement;
    if (
      activeEl instanceof HTMLElement &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.isContentEditable)
    ) {
      document.execCommand?.("undo");
      return;
    }
    if (useProjectStore.getState().past.length === 0) return;
    undo();
    showToast(tr("Action annulée", "Undone"));
  }, [undo, showToast, tr]);

  const handleGlobalRedo = useCallback(() => {
    const activeEl = document.activeElement;
    if (
      activeEl instanceof HTMLElement &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.isContentEditable)
    ) {
      document.execCommand?.("redo");
      return;
    }
    if (useProjectStore.getState().future.length === 0) return;
    redo();
    showToast(tr("Action rétablie", "Redone"));
  }, [redo, showToast, tr]);

  // Global keyboard shortcuts (Cmd/Ctrl+, Settings; Ctrl+Z / Cmd+Z Undo/Redo across MCD/MLD/SQL; file shortcuts on Web/Windows)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      const key = event.key.toLowerCase();

      if (key === ",") {
        event.preventDefault();
        setSettingsOpen(true);
        return;
      }

      const target = event.target;
      const isEditingText =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (!isEditingText && key === "z") {
        // On macOS desktop, Cmd+Z is handled by the native menu; Ctrl+Z is always handled here
        if (usesNativeMacMenu && event.metaKey && !event.ctrlKey) return;
        event.preventDefault();
        if (event.shiftKey) {
          handleGlobalRedo();
        } else {
          handleGlobalUndo();
        }
        return;
      }

      if (!isEditingText && key === "y") {
        event.preventDefault();
        handleGlobalRedo();
        return;
      }

      if (usesNativeMacMenu) return;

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
  }, [
    usesNativeMacMenu,
    setSettingsOpen,
    handleGlobalUndo,
    handleGlobalRedo,
    handleSave,
    handleOpenFile,
    createNewTab,
  ]);

  // Connexion aux actions de la barre de menus système macOS (Tauri)
  const menuHandlersRef = useRef<(action: NativeMenuAction) => void>(() => {});
  useEffect(() => {
    menuHandlersRef.current = (action) => {
      switch (action) {
        case "app-settings":
          setSettingsOpen(true);
          break;
        case "app-check-updates":
          setUpdateModalOpen(true);
          void handleCheckUpdates();
          break;
        case "file-new":
          createNewTab();
          setShowWelcome(false);
          setActiveView("mcd");
          break;
        case "file-open":
          void handleOpenFile();
          break;
        case "file-save":
          void handleSave(false);
          break;
        case "file-save-as":
          void handleSave(true);
          break;
        case "export-svg":
          void handleExportSvg();
          break;
        case "export-png":
          void handleExportPng();
          break;
        case "export-pdf":
          void handleExportPdf();
          break;
        case "export-sql":
          void handleExportSql();
          break;
        case "export-jmerise":
          void handleExportJmerise();
          break;
        case "edit-undo":
          handleGlobalUndo();
          break;
        case "edit-redo":
          handleGlobalRedo();
          break;
        case "view-mcd":
          setShowWelcome(false);
          setActiveView("mcd");
          break;
        case "view-mld":
          setShowWelcome(false);
          setActiveView("mld");
          break;
        case "view-sql":
          setShowWelcome(false);
          setActiveView("sql");
          break;
        case "view-toggle-inspector":
          toggleInspector();
          break;
      }
    };
  });

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let active = true;
    void initNativeMenuListener((action) => {
      if (active) menuHandlersRef.current(action);
    }).then((unlisten) => {
      if (active) cleanup = unlisten;
      else unlisten();
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, []);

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
            aria-label={tr("Accueil et modèles", "Home and templates")}
            aria-pressed={showWelcome}
            title={tr("Écran d'accueil & modèles", "Welcome screen & templates")}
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
              {tr("Sans limite d'entités", "Unlimited entities")}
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
              aria-label={tr("Écran d'accueil", "Welcome screen")}
              title={tr("Accueil & modèles", "Home & templates")}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                showWelcome
                  ? "border-border bg-active text-foreground shadow-surface"
                  : "border-transparent text-secondary hover:bg-hover hover:text-foreground"
              }`}
            >
              <Home className="h-3.5 w-3.5" />
            </button>

            {!usesNativeMacMenu && (
              <>
                <button
                  type="button"
                  onClick={() => void handleOpenFile()}
                  aria-label={tr(
                    "Ouvrir un fichier .modelya",
                    "Open a .modelya file",
                  )}
                  title={tr(
                    "Ouvrir .modelya (⌘O / Ctrl+O)",
                    "Open .modelya (⌘O / Ctrl+O)",
                  )}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {tr("Ouvrir", "Open")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSave(false)}
                  aria-label={tr("Enregistrer le projet", "Save project")}
                  title={tr(
                    "Enregistrer .modelya (⌘S / Ctrl+S)",
                    "Save .modelya (⌘S / Ctrl+S)",
                  )}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {tr("Enregistrer", "Save")}
                  </span>
                  {isDirty && (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sélecteur d'onglets MCD / MLD / SQL */}
        <nav
          aria-label={tr("Vues du schéma", "Schema views")}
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
          {updateResult?.status === "available" && (
            <button
              type="button"
              onClick={() => setUpdateModalOpen(true)}
              aria-label={tr(
                `Mise à jour disponible : v${updateResult.latestVersion}`,
                `Update available: v${updateResult.latestVersion}`,
              )}
              title={tr(
                `Nouvelle version v${updateResult.latestVersion} disponible`,
                `New version v${updateResult.latestVersion} available`,
              )}
              className="relative inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent-border bg-accent-soft px-2 text-xs font-medium text-accent transition-colors hover:bg-accent/15"
            >
              <ArrowUpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                v{updateResult.latestVersion}
              </span>
            </button>
          )}

          {!usesNativeMacMenu && (
            <>
              <ExportMenu
                onExportSvg={() => void handleExportSvg()}
                onExportPng={() => void handleExportPng()}
                onExportPdf={() => void handleExportPdf()}
                onExportSql={() => void handleExportSql()}
                onExportJmerise={() => void handleExportJmerise()}
                onSaveAs={() => void handleSave(true)}
              />

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={tr("Paramètres", "Settings")}
                title={tr("Paramètres (⌘, / Ctrl+,)", "Settings (⌘, / Ctrl+,)")}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                  settingsOpen
                    ? "border-border bg-active text-foreground shadow-surface"
                    : "border-border-subtle text-secondary hover:bg-hover hover:text-foreground"
                }`}
              >
                <Settings className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleInspector}
            aria-label={tr(
              "Afficher ou masquer l'inspecteur",
              "Toggle inspector",
            )}
            aria-pressed={inspectorOpen}
            title={tr("Inspecteur", "Inspector")}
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

        <SettingsModal
          open={settingsOpen}
          checkingUpdates={checkingUpdates}
          updateResult={updateResult}
          onClose={() => setSettingsOpen(false)}
          onCheckUpdates={() => void handleCheckUpdates()}
          onOpenUpdateDetails={() => setUpdateModalOpen(true)}
        />

        <UpdateModal
          open={updateModalOpen}
          checking={checkingUpdates}
          result={updateResult}
          onClose={() => setUpdateModalOpen(false)}
          onRecheck={() => void handleCheckUpdates()}
        />
      </div>
    </div>
  );
}
