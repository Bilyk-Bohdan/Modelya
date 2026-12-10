import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Pencil,
  Sparkles,
  X,
} from "lucide-react";
import {
  formatMldRelationalText,
  type MldModel,
  type MldTable,
  type MldTextParseError,
} from "@/core";
import { useT } from "@/lib/i18n";
import { useProjectStore } from "@/store/projectStore";

interface MldRelationalTextPanelProps {
  mld: MldModel;
  selectedTableId: string | null;
  fullHeight?: boolean;
  onSelectTable: (table: MldTable) => void;
}

const EXAMPLE_PLACEHOLDER_FR = `clients (id_client, nom, email)
commandes (id_commande, date_commande, #id_client)`;

const EXAMPLE_PLACEHOLDER_EN = `customers (customer_id, name, email)
orders (order_id, order_date, #customer_id)`;

const EXAMPLE_PLACEHOLDER_UK = `klienty (id_klienta, imya, email)
zamovlennya (id_zamovlennya, data_zamovlennya, #id_klienta)`;

export function MldRelationalTextPanel({
  mld,
  selectedTableId,
  fullHeight = false,
  onSelectTable,
}: MldRelationalTextPanelProps) {
  const { locale, tr } = useT();
  const applyMldRelationalText = useProjectStore(
    (s) => s.applyMldRelationalText,
  );

  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [errors, setErrors] = useState<MldTextParseError[]>([]);
  const [appliedBanner, setAppliedBanner] = useState(false);

  const handleCopy = async () => {
    const text = formatMldRelationalText(mld);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleStartEdit = () => {
    setDraft(formatMldRelationalText(mld));
    setErrors([]);
    setAppliedBanner(false);
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setErrors([]);
    setEditing(false);
  };

  const handleApply = () => {
    const result = applyMldRelationalText(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    setEditing(false);
    setAppliedBanner(true);
    setTimeout(() => setAppliedBanner(false), 2200);
  };

  return (
    <section
      aria-label={tr(
        "MLD en notation relationnelle textuelle",
        "Textual relational MLD",
      )}
      className={`flex flex-col border-border-subtle bg-surface ${
        fullHeight
          ? "min-h-0 flex-1"
          : editing
            ? "h-64 shrink-0 border-t"
            : "h-48 shrink-0 border-t"
      }`}
    >
      {/* En-tête du panneau textuel */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-subtle/60 px-4 py-1.5">
        <div className="flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-accent" />
          <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
            {tr(
              "Schéma relationnel (MLD textuel)",
              "Relational schema (Text MLD)",
            )}
          </h3>
          {!editing && (
            <span className="hidden text-[10px] text-muted sm:inline">
              ·{" "}
              <span className="underline decoration-merise-pk underline-offset-2">
                {tr("Clé primaire", "Primary key")}
              </span>{" "}
              ·{" "}
              <span className="font-mono text-merise-fk">
                {tr("#Clé étrangère", "#Foreign key")}
              </span>
            </span>
          )}
          {appliedBanner && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
              <Check className="h-3 w-3" />
              {tr("Synchronisé (MCD + MLD + SQL)", "Synced (MCD + MLD + SQL)")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {editing ? (
            <>
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-0.5 text-[11px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
              >
                <X className="h-3 w-3" />
                {tr("Annuler", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleApply}
                title={tr("Appliquer (⌘↵ / Ctrl+Entrée)", "Apply (⌘↵ / Ctrl+Enter)")}
                className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                <Sparkles className="h-3 w-3" />
                {tr("Appliquer au modèle", "Apply to model")}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleStartEdit}
                className="inline-flex items-center gap-1 rounded-md border border-accent-border bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/15"
              >
                <Pencil className="h-3 w-3" />
                {tr("Écrire / Modifier", "Write / Edit")}
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={mld.tables.length === 0}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-hover disabled:opacity-40"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-merise-fk" />
                    {tr("Copié !", "Copied!")}
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-secondary" />
                    {tr("Copier le texte", "Copy text")}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Édition texte -> MCD + MLD + SQL */}
      {editing ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
          <p className="text-[11px] text-muted">
            {tr(
              "Écrivez une table par ligne : nom (cle_primaire, attribut, #cle_etrangere). Utilisez * pour forcer une PK composée, : TYPE pour typer, et ⌘↵ pour appliquer.",
              "Write one table per line: name (primary_key, column, #foreign_key). Use * for composite PKs, : TYPE for types, and ⌘↵ to apply.",
            )}
          </p>

          <textarea
            aria-label={tr("Éditeur MLD textuel", "Textual MLD editor")}
            autoFocus
            spellCheck={false}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (errors.length > 0) setErrors([]);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                handleApply();
              } else if (e.key === "Escape") {
                e.preventDefault();
                handleCancelEdit();
              }
            }}
            placeholder={
              locale === "en"
                ? EXAMPLE_PLACEHOLDER_EN
                : locale === "uk"
                  ? EXAMPLE_PLACEHOLDER_UK
                  : EXAMPLE_PLACEHOLDER_FR
            }
            className="min-h-0 flex-1 resize-none rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-accent"
          />

          {errors.length > 0 && (
            <div
              role="alert"
              className="max-h-20 space-y-1 overflow-y-auto rounded-lg border border-merise-error/40 bg-merise-error/10 px-3 py-1.5 text-[11px] text-merise-error"
            >
              {errors.map((err, i) => (
                <p key={`${err.lineNumber}-${i}`} className="flex items-start gap-1.5">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>
                    {locale === "en"
                      ? err.messageEn
                      : locale === "uk"
                        ? (err.messageUk ?? err.messageEn)
                        : err.messageFr}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Mode Lecture synchronisé en direct */
        <div
          data-testid="mld-relational-text"
          className="min-h-0 flex-1 overflow-y-auto px-4 py-2.5 font-mono text-xs leading-relaxed"
        >
          {mld.tables.length === 0 ? (
            <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted">
              <span className="italic">
                {tr(
                  "Aucune table pour l'instant — créez des entités dans le MCD ou",
                  "No tables yet — create entities in the MCD or",
                )}
              </span>
              <button
                type="button"
                onClick={handleStartEdit}
                className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
              >
                {tr(
                  "écrivez directement votre MLD en texte",
                  "write your MLD directly as text",
                )}
              </button>
            </div>
          ) : (
            <ul className="space-y-1">
              {mld.tables.map((table) => {
                const isSelected = table.id === selectedTableId;
                return (
                  <li key={table.id}>
                    <button
                      type="button"
                      aria-label={`Relation ${table.name}`}
                      onClick={() => onSelectTable(table)}
                      className={`w-full rounded-md px-2 py-1 text-left transition-colors ${
                        isSelected
                          ? "bg-accent-soft text-foreground ring-1 ring-accent-border"
                          : "hover:bg-hover"
                      }`}
                    >
                      <span className="font-semibold text-foreground">
                        {table.name}
                      </span>
                      <span className="text-muted"> (</span>
                      {table.columns.map((col, idx) => (
                        <span key={col.id}>
                          {idx > 0 && <span className="text-muted">, </span>}
                          <span
                            className={`${
                              col.isPrimaryKey
                                ? "font-semibold underline decoration-merise-pk underline-offset-2"
                                : ""
                            } ${
                              col.isForeignKey
                                ? "text-merise-fk"
                                : col.isPrimaryKey
                                  ? "text-foreground"
                                  : "text-secondary"
                            }`}
                          >
                            {col.isForeignKey ? `#${col.name}` : col.name}
                          </span>
                        </span>
                      ))}
                      <span className="text-muted">)</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
