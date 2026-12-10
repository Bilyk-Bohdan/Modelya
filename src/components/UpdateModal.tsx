import { useState, type MouseEvent } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import {
  CURRENT_APP_VERSION,
  GITHUB_RELEASES_PAGE_URL,
  MACOS_INSTALL_COMMAND,
  openExternalUrl,
  type UpdateCheckResult,
} from "@/lib/updater";
import { useT } from "@/lib/i18n";

interface UpdateModalProps {
  open: boolean;
  checking: boolean;
  result: UpdateCheckResult | null;
  onClose: () => void;
  onRecheck: () => void;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} Mo`;
}

export function UpdateModal({
  open,
  checking,
  result,
  onClose,
  onRecheck,
}: UpdateModalProps) {
  const { tr } = useT();
  const [copiedCommand, setCopiedCommand] = useState(false);
  if (!open) return null;

  const currentVersion = result?.currentVersion ?? CURRENT_APP_VERSION;
  const isMacUpdate =
    result?.status === "available" &&
    (result.platformHint === "macos-arm64" ||
      result.platformHint === "macos-x64");

  const handleOpenLink = (url: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    void openExternalUrl(url);
  };

  const handleCopyMacCommand = async () => {
    try {
      await navigator.clipboard.writeText(MACOS_INSTALL_COMMAND);
      setCopiedCommand(true);
      window.setTimeout(() => setCopiedCommand(false), 2000);
    } catch {
      // Clipboard indisponible
    }
  };

  const releasePageUrl =
    result && result.status !== "error"
      ? result.releaseUrl
      : GITHUB_RELEASES_PAGE_URL;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr("Mises à jour de Modelya", "Modelya Updates")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-elevated shadow-float">
        {/* En-tête */}
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-foreground">
              {tr("Mises à jour de Modelya", "Modelya Updates")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Fermer", "Close")}
            className="rounded-lg p-1 text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corps */}
        <div className="space-y-4 p-4">
          <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-subtle px-3 py-2 text-xs">
            <span className="text-secondary">
              {tr("Version installée", "Installed version")}
            </span>
            <span className="font-mono font-semibold text-foreground">
              v{currentVersion}
            </span>
          </div>

          {checking ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-secondary">
              <RefreshCw className="h-4 w-4 animate-spin text-accent" />
              {tr(
                "Vérification des nouvelles versions sur GitHub…",
                "Checking for new releases on GitHub…",
              )}
            </div>
          ) : result?.status === "available" ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-accent-border bg-accent-soft p-3">
                <p className="text-xs font-semibold text-accent">
                  {tr(
                    `Nouvelle version disponible : v${result.latestVersion}`,
                    `New version available: v${result.latestVersion}`,
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-secondary">
                  {result.releaseName}
                </p>
              </div>

              {result.releaseNotes && (
                <div className="max-h-40 overflow-y-auto rounded-lg border border-border-subtle bg-subtle p-2.5 text-[11px] leading-relaxed whitespace-pre-wrap text-secondary">
                  {result.releaseNotes}
                </div>
              )}

              {isMacUpdate ? (
                <div className="space-y-2 rounded-xl border border-border bg-subtle p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Terminal className="h-3.5 w-3.5 text-accent" />
                    {tr(
                      "Mettre à jour sur macOS (Terminal)",
                      "Update on macOS (Terminal)",
                    )}
                  </div>
                  <p className="text-[11px] text-secondary">
                    {tr(
                      "Copiez et collez cette commande dans le Terminal pour installer la nouvelle version sans blocage Gatekeeper :",
                      "Copy and paste this command in Terminal to install the new version without Gatekeeper warnings:",
                    )}
                  </p>
                  <code className="block overflow-x-auto rounded-lg border border-border-subtle bg-canvas px-2.5 py-2 font-mono text-[10.5px] text-foreground select-all">
                    {MACOS_INSTALL_COMMAND}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyMacCommand()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
                  >
                    {copiedCommand ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {tr("Commande copiée !", "Command copied!")}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {tr("Copier la commande", "Copy command")}
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <>
                  {result.recommendedAsset && (
                    <a
                      href={result.recommendedAsset.downloadUrl}
                      onClick={handleOpenLink(result.recommendedAsset.downloadUrl)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {tr("Télécharger", "Download")}{" "}
                      {result.recommendedAsset.name}
                      {result.recommendedAsset.size > 0 && (
                        <span className="opacity-80">
                          ({formatFileSize(result.recommendedAsset.size)})
                        </span>
                      )}
                    </a>
                  )}

                  {result.allAssets.length > 1 && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">
                        {tr("Tous les installateurs", "All installers")}
                      </p>
                      <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
                        {result.allAssets.map((asset) => (
                          <a
                            key={asset.name}
                            href={asset.downloadUrl}
                            onClick={handleOpenLink(asset.downloadUrl)}
                            className="flex items-center justify-between rounded-lg border border-border-subtle bg-subtle px-2.5 py-1.5 text-[11px] text-foreground transition-colors hover:border-border hover:bg-hover"
                          >
                            <span className="truncate font-mono">
                              {asset.name}
                            </span>
                            <span className="ml-2 shrink-0 text-[10px] text-muted">
                              {formatFileSize(asset.size)}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : result?.status === "up-to-date" ? (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <CheckCircle2 className="h-7 w-7 text-merise-fk" />
              <p className="text-xs font-semibold text-foreground">
                {tr("Modelya est à jour !", "Modelya is up to date!")}
              </p>
              <p className="text-[11px] text-secondary">
                {tr(
                  `Vous utilisez déjà la dernière version publiée (v${result.latestVersion}).`,
                  `You are already running the latest release (v${result.latestVersion}).`,
                )}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-border-subtle bg-subtle p-3 text-xs text-secondary">
              {result?.status === "error"
                ? result.error
                : tr(
                    "Cliquez sur « Vérifier maintenant » pour consulter GitHub Releases.",
                    'Click "Check now" to query GitHub Releases.',
                  )}
            </div>
          )}
        </div>

        {/* Pied */}
        <div className="flex items-center justify-between border-t border-border-subtle px-4 py-2.5">
          <a
            href={releasePageUrl}
            onClick={handleOpenLink(releasePageUrl)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary hover:text-foreground"
          >
            {tr("Voir sur GitHub", "View on GitHub")}
            <ExternalLink className="h-3 w-3" />
          </a>

          <button
            type="button"
            disabled={checking}
            onClick={onRecheck}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-hover disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${checking ? "animate-spin" : ""}`}
            />
            {tr("Vérifier maintenant", "Check now")}
          </button>
        </div>
      </div>
    </div>
  );
}
