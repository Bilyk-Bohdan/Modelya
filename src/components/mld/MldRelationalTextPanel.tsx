import { useState } from "react";
import { Check, Copy, FileText } from "lucide-react";
import {
  formatMldRelationalText,
  type MldModel,
  type MldTable,
} from "@/core";
import { useT } from "@/lib/i18n";

interface MldRelationalTextPanelProps {
  mld: MldModel;
  selectedTableId: string | null;
  fullHeight?: boolean;
  onSelectTable: (table: MldTable) => void;
}

export function MldRelationalTextPanel({
  mld,
  selectedTableId,
  fullHeight = false,
  onSelectTable,
}: MldRelationalTextPanelProps) {
  const { tr } = useT();
  const [copied, setCopied] = useState(false);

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

  return (
    <section
      aria-label="MLD en notation relationnelle textuelle"
      className={`flex flex-col border-border-subtle bg-surface ${
        fullHeight
          ? "min-h-0 flex-1"
          : "h-48 shrink-0 border-t"
      }`}
    >
      {/* En-tête du panneau textuel */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-subtle/60 px-4 py-1.5">
        <div className="flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-accent" />
          <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
            {tr("Schéma relationnel (MLD textuel)", "Relational schema (Text MLD)")}
          </h3>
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
        </div>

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
      </div>

      {/* Lignes relationnelles générées automatiquement */}
      <div
        data-testid="mld-relational-text"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-2.5 font-mono text-xs leading-relaxed"
      >
        {mld.tables.length === 0 ? (
          <p className="font-sans text-xs italic text-muted">
            Ajoutez des entités dans le MCD pour générer automatiquement le MLD
            relationnel.
          </p>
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
    </section>
  );
}
