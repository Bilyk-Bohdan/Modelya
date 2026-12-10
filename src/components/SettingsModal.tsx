import { useEffect, useState } from "react";
import {
  ArrowUpCircle,
  CheckCircle2,
  Languages,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  X,
} from "lucide-react";
import type { SqlDialect } from "@/core";
import { getFullscreenState, setFullscreenState } from "@/lib/fullscreen";
import { useT } from "@/lib/i18n";
import type { ThemePreference } from "@/lib/theme";
import {
  CURRENT_APP_VERSION,
  type UpdateCheckResult,
} from "@/lib/updater";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore, type EdgeRoutingStyle, type Locale } from "@/store/uiStore";

interface SettingsModalProps {
  open: boolean;
  checkingUpdates: boolean;
  updateResult: UpdateCheckResult | null;
  onClose: () => void;
  onCheckUpdates: () => void;
  onOpenUpdateDetails: () => void;
}

const DIALECT_OPTIONS: Array<{ id: SqlDialect; label: string }> = [
  { id: "postgresql", label: "PostgreSQL" },
  { id: "mysql", label: "MySQL" },
  { id: "sqlite", label: "SQLite" },
];

export function SettingsModal({
  open,
  checkingUpdates,
  updateResult,
  onClose,
  onCheckUpdates,
  onOpenUpdateDetails,
}: SettingsModalProps) {
  const { tr } = useT();
  const {
    themePreference,
    locale,
    edgeRoutingStyle,
    defaultSqlDialect,
    autoCheckUpdates,
    setThemePreference,
    setLocale,
    setEdgeRoutingStyle,
    setDefaultSqlDialect,
    setAutoCheckUpdates,
  } = useUiStore();
  const setSqlDialect = useProjectStore((s) => s.setSqlDialect);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getFullscreenState().then((fs) => {
      if (active) setIsFullscreen(fs);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onFsChange = () => {
      void getFullscreenState().then((fs) => {
        if (active) setIsFullscreen(fs);
      });
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, [open, onClose]);

  if (!open) return null;

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    icon: typeof Sun;
  }> = [
    { id: "light", label: tr("Clair", "Light"), icon: Sun },
    { id: "dark", label: tr("Sombre", "Dark"), icon: Moon },
    { id: "system", label: tr("Système", "System"), icon: Monitor },
  ];

  const routingOptions: Array<{ id: EdgeRoutingStyle; label: string }> = [
    { id: "orthogonal", label: tr("Orthogonaux", "Orthogonal") },
    { id: "straight", label: tr("Droits", "Straight") },
  ];

  const localeOptions: Array<{ id: Locale; label: string }> = [
    { id: "fr", label: "Français" },
    { id: "en", label: "English" },
    { id: "uk", label: "Українська" },
  ];

  const handleToggleFullscreen = async () => {
    const next = await setFullscreenState(!isFullscreen);
    setIsFullscreen(next);
  };

  const handleDialectChange = (dialect: SqlDialect) => {
    setDefaultSqlDialect(dialect);
    setSqlDialect(dialect);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr("Paramètres", "Settings")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-elevated shadow-float">
        {/* En-tête */}
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-foreground">
              {tr("Paramètres", "Settings")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Fermer les paramètres", "Close settings")}
            className="rounded-lg p-1 text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenu (page unique courte) */}
        <div className="divide-y divide-border-subtle px-4 py-1">
          {/* 1. Thème */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                {tr("Thème", "Theme")}
              </p>
              <p className="text-[11px] text-muted">
                {tr("Apparence de l'interface", "Interface appearance")}
              </p>
            </div>
            <div
              role="group"
              aria-label={tr("Thème de l'interface", "Interface theme")}
              className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
            >
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const active = themePreference === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setThemePreference(option.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border border-border-subtle bg-active text-foreground shadow-surface"
                        : "border border-transparent text-secondary hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Langue */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2">
              <Languages className="h-3.5 w-3.5 shrink-0 text-muted" />
              <div>
                <p className="text-xs font-medium text-foreground">
                  {tr("Langue", "Language")}
                </p>
                <p className="text-[11px] text-muted">
                  {tr("Français par défaut", "French by default")}
                </p>
              </div>
            </div>
            <div
              role="group"
              aria-label={tr("Langue de l'interface", "Interface language")}
              className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
            >
              {localeOptions.map((opt) => {
                const active = locale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLocale(opt.id)}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border border-border-subtle bg-active text-foreground shadow-surface"
                        : "border border-transparent text-secondary hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Mode plein écran */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                {tr("Mode plein écran", "Fullscreen mode")}
              </p>
              <p className="text-[11px] text-muted">
                {tr(
                  "Maximiser l'espace de travail",
                  "Maximize the workspace canvas",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-pressed={isFullscreen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isFullscreen
                  ? "border-accent-border bg-accent-soft text-accent"
                  : "border-border bg-subtle text-foreground hover:bg-hover"
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  {tr("Quitter", "Exit")}
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  {tr("Activer", "Enable")}
                </>
              )}
            </button>
          </div>

          {/* 4. Style des traits */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                {tr("Style des traits", "Edge style")}
              </p>
              <p className="text-[11px] text-muted">
                {tr("Liaisons sur le MCD et le MLD", "MCD and MLD connectors")}
              </p>
            </div>
            <div
              role="group"
              aria-label={tr("Style des traits par défaut", "Default edge style")}
              className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
            >
              {routingOptions.map((opt) => {
                const active = edgeRoutingStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEdgeRoutingStyle(opt.id)}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border border-border-subtle bg-active text-foreground shadow-surface"
                        : "border border-transparent text-secondary hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Dialecte SQL par défaut */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                {tr("Dialecte SQL par défaut", "Default SQL dialect")}
              </p>
              <p className="text-[11px] text-muted">
                {tr("Cible SQL active au démarrage", "Active SQL target on launch")}
              </p>
            </div>
            <div
              role="group"
              aria-label={tr("Dialecte SQL par défaut", "Default SQL dialect")}
              className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
            >
              {DIALECT_OPTIONS.map((opt) => {
                const active = defaultSqlDialect === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleDialectChange(opt.id)}
                    aria-pressed={active}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border border-border-subtle bg-active text-foreground shadow-surface"
                        : "border border-transparent text-secondary hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Mises à jour */}
          <div className="space-y-2.5 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-foreground">
                  {tr("Mises à jour", "Updates")}
                </p>
                <p className="text-[11px] text-muted">
                  {tr("Version installée :", "Installed version:")}{" "}
                  <span className="font-mono text-foreground">
                    v{updateResult?.currentVersion ?? CURRENT_APP_VERSION}
                  </span>
                </p>
              </div>

              {updateResult?.status === "available" ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUpdateDetails();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  {tr(
                    `Mettre à jour (v${updateResult.latestVersion})`,
                    `Update (v${updateResult.latestVersion})`,
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingUpdates}
                  onClick={onCheckUpdates}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${checkingUpdates ? "animate-spin" : ""}`}
                  />
                  {checkingUpdates
                    ? tr("Vérification…", "Checking…")
                    : tr("Vérifier maintenant", "Check now")}
                </button>
              )}
            </div>

            {updateResult?.status === "up-to-date" && (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-merise-fk">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tr("Modelya est à jour.", "Modelya is up to date.")}
              </p>
            )}
            {updateResult?.status === "error" && (
              <p className="text-[11px] text-muted">{updateResult.error}</p>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-secondary">
              <input
                type="checkbox"
                checked={autoCheckUpdates}
                onChange={(e) => setAutoCheckUpdates(e.target.checked)}
                className="accent-accent"
              />
              <span>
                {tr(
                  "Vérifier automatiquement les mises à jour au lancement",
                  "Automatically check for updates on launch",
                )}
              </span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
