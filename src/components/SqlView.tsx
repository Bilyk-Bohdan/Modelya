import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  SlidersHorizontal,
} from "lucide-react";
import {
  generateSql,
  normalizeIdentifier,
  type FkNamingConvention,
  type InheritanceStrategy,
  type MldModel,
  type ReferentialAction,
  type SqlDialect,
  type ValidationDiagnostic,
} from "@/core";
import { useProjectStore } from "@/store/projectStore";

const DIALECT_OPTIONS: Array<{ id: SqlDialect; label: string }> = [
  { id: "postgresql", label: "PostgreSQL" },
  { id: "mysql", label: "MySQL" },
  { id: "sqlite", label: "SQLite" },
];

interface SqlViewProps {
  mld: MldModel;
  diagnostics: ValidationDiagnostic[];
}

export function SqlView({ mld, diagnostics }: SqlViewProps) {
  const {
    project,
    sqlDialect,
    quoteAllIdentifiers,
    setSqlDialect,
    setQuoteAllIdentifiers,
    updateMldOptions,
  } = useProjectStore();

  const [copied, setCopied] = useState(false);

  const sql = useMemo(
    () =>
      generateSql(mld, sqlDialect, {
        projectName: project.name,
        quoteAllIdentifiers,
      }),
    [mld, sqlDialect, project.name, quoteAllIdentifiers],
  );

  const sqlLines = useMemo(() => sql.split("\n"), [sql]);
  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const fkCount = mld.tables.reduce((acc, t) => acc + t.foreignKeys.length, 0);
  const indexCount = mld.tables.reduce((acc, t) => acc + t.indexes.length, 0);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleDownload = () => {
    const filename = `${normalizeIdentifier(project.name, true)}_${sqlDialect}.sql`;
    const blob = new Blob([sql], { type: "text/sql;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const { mldOptions } = project;

  return (
    <section
      aria-label="Aperçu SQL"
      className="flex h-full flex-col bg-canvas text-foreground"
    >
      {/* Barre d'outils SQL */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Sélecteur de dialecte */}
          <div
            role="group"
            aria-label="Dialecte SQL"
            className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
          >
            {DIALECT_OPTIONS.map((dialect) => {
              const isActive = sqlDialect === dialect.id;
              return (
                <button
                  key={dialect.id}
                  type="button"
                  onClick={() => setSqlDialect(dialect.id)}
                  aria-pressed={isActive}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    isActive
                      ? "border border-border-subtle bg-active text-foreground shadow-surface"
                      : "border border-transparent text-secondary hover:text-foreground"
                  }`}
                >
                  {dialect.label}
                </button>
              );
            })}
          </div>

          {/* Statistiques MLD */}
          <div className="hidden items-center gap-2 text-[11px] text-muted md:flex">
            <span className="rounded-md border border-border-subtle bg-subtle px-2 py-0.5 text-secondary">
              {mld.tables.length} table{mld.tables.length > 1 ? "s" : ""}
            </span>
            <span className="rounded-md border border-border-subtle bg-subtle px-2 py-0.5 text-secondary">
              {fkCount} FK
            </span>
            <span className="rounded-md border border-border-subtle bg-subtle px-2 py-0.5 text-secondary">
              {indexCount} index
            </span>
            {errorCount === 0 ? (
              <span className="inline-flex items-center gap-1 text-merise-fk">
                <CheckCircle2 className="h-3.5 w-3.5" />
                MCD valide
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-merise-error">
                <AlertTriangle className="h-3.5 w-3.5" />
                {errorCount} erreur{errorCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-merise-fk" />
                Copié
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-secondary" />
                Copier
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter .sql
          </button>
        </div>
      </div>

      {/* Options de transformation MCD -> MLD -> SQL */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-subtle bg-surface/60 px-4 py-2 text-xs text-secondary">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted uppercase">
          <SlidersHorizontal className="h-3 w-3" />
          Options MLD
        </span>

        <label className="flex items-center gap-1.5">
          <span className="text-muted">Héritage :</span>
          <select
            aria-label="Stratégie d'héritage"
            value={mldOptions.defaultInheritanceStrategy}
            onChange={(e) =>
              updateMldOptions({
                defaultInheritanceStrategy: e.target
                  .value as InheritanceStrategy,
              })
            }
            className="rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="joined">Table par classe (Joined)</option>
            <option value="single_table">Table unique (Single Table)</option>
            <option value="table_per_class">
              Table par classe concrète
            </option>
          </select>
        </label>

        <label className="flex items-center gap-1.5">
          <span className="text-muted">Clés étrangères :</span>
          <select
            aria-label="Convention de nommage des clés étrangères"
            value={mldOptions.fkNamingConvention}
            onChange={(e) =>
              updateMldOptions({
                fkNamingConvention: e.target.value as FkNamingConvention,
              })
            }
            className="rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="role_or_entity_id">rôle / entité_id</option>
            <option value="entity_id">entité_id</option>
            <option value="id_entity">id_entité</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5">
          <span className="text-muted">ON DELETE :</span>
          <select
            aria-label="Action ON DELETE par défaut"
            value={mldOptions.defaultOnDelete}
            onChange={(e) =>
              updateMldOptions({
                defaultOnDelete: e.target.value as ReferentialAction,
              })
            }
            className="rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="RESTRICT">RESTRICT</option>
            <option value="CASCADE">CASCADE</option>
            <option value="SET NULL">SET NULL</option>
            <option value="NO ACTION">NO ACTION</option>
          </select>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={mldOptions.snakeCaseIdentifiers}
            onChange={(e) =>
              updateMldOptions({ snakeCaseIdentifiers: e.target.checked })
            }
            className="accent-accent"
          />
          <span>snake_case</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={mldOptions.autoIndexForeignKeys}
            onChange={(e) =>
              updateMldOptions({ autoIndexForeignKeys: e.target.checked })
            }
            className="accent-accent"
          />
          <span>Index FK auto</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={quoteAllIdentifiers}
            onChange={(e) => setQuoteAllIdentifiers(e.target.checked)}
            className="accent-accent"
          />
          <span>Quotes strictes</span>
        </label>
      </div>

      {/* Aperçu du script SQL */}
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div className="overflow-hidden rounded-xl border border-border bg-elevated shadow-float">
          <pre
            data-testid="sql-output"
            className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground"
          >
            <code>
              {sqlLines.map((line, index) => (
                <div key={index} className="flex">
                  <span className="mr-4 inline-block w-8 shrink-0 text-right text-muted select-none">
                    {index + 1}
                  </span>
                  <span
                    className={
                      line.trimStart().startsWith("--")
                        ? "text-muted"
                        : "text-foreground"
                    }
                  >
                    {line || " "}
                  </span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </section>
  );
}
