import { useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  KeyRound,
  Link2,
  ListFilter,
  Plus,
  RotateCcw,
  Table2,
  Trash2,
} from "lucide-react";
import type {
  MldModel,
  MldTable,
  Position,
  ReferentialAction,
} from "@/core";
import { useT } from "@/lib/i18n";
import {
  useProjectStore,
  type EditorSelection,
} from "@/store/projectStore";

interface MldInspectorProps {
  mld: MldModel;
  onJumpToMcdSource: (selection: EditorSelection, position: Position) => void;
  onFocusMldTable: (table: MldTable) => void;
}

export function MldInspector({
  mld,
  onJumpToMcdSource,
  onFocusMldTable,
}: MldInspectorProps) {
  const { tr } = useT();
  const {
    project,
    selectedMldTableId,
    setSelectedMldTableId,
    updateMldTableOverride,
    addMldCustomIndex,
    deleteMldCustomIndex,
    updateMldOptions,
  } = useProjectStore();

  const [newIndexCol, setNewIndexCol] = useState("");
  const [newIndexUnique, setNewIndexUnique] = useState(false);

  const selectedTable = selectedMldTableId
    ? mld.tables.find((t) => t.id === selectedMldTableId)
    : undefined;

  if (selectedTable) {
    const override = project.mldOptions.tableOverrides[selectedTable.sourceId];
    const customIndexes = override?.indexes ?? [];
    const customIndexNames = new Set(customIndexes.map((idx) => idx.name));

    const handleOpenMcdSource = () => {
      if (selectedTable.sourceKind === "entity") {
        const entity = project.mcd.entities.find(
          (e) => e.id === selectedTable.sourceId,
        );
        if (entity) {
          onJumpToMcdSource({ kind: "entity", id: entity.id }, entity.position);
        }
      } else {
        const assoc = project.mcd.associations.find(
          (a) => a.id === selectedTable.sourceId,
        );
        if (assoc) {
          onJumpToMcdSource(
            { kind: "association", id: assoc.id },
            assoc.position,
          );
        }
      }
    };

    const handleAddIndex = () => {
      const colName = newIndexCol || selectedTable.columns[0]?.name;
      if (!colName) return;
      const prefix = newIndexUnique ? "uq" : "idx";
      addMldCustomIndex(selectedTable.sourceId, {
        name: `${prefix}_${selectedTable.name}_${colName}`,
        columns: [colName],
        isUnique: newIndexUnique,
      });
      setNewIndexUnique(false);
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedMldTableId(null)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" />
            {tr("Tables MLD", "MLD Tables")}
          </button>

          <button
            type="button"
            onClick={handleOpenMcdSource}
            className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-subtle px-2 py-1 text-[11px] font-medium text-accent hover:border-border hover:bg-hover"
          >
            <ExternalLink className="h-3 w-3" />
            {tr("Éditer MCD", "Edit MCD")}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-merise-entity" />
          <div className="min-w-0">
            <h2 className="truncate font-mono text-xs font-semibold text-foreground">
              {selectedTable.name}
            </h2>
            <p className="text-[10px] text-muted">
              {selectedTable.sourceKind === "association"
                ? "Table d'association (N-N / n-aire)"
                : "Table dérivée d'une entité"}
            </p>
          </div>
        </div>

        {/* Surcharge du nom SQL */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="mld-table-name"
              className="text-[11px] font-medium text-secondary"
            >
              Nom SQL personnalisé
            </label>
            {override?.tableName && (
              <button
                type="button"
                onClick={() =>
                  updateMldTableOverride(selectedTable.sourceId, {
                    tableName: undefined,
                  })
                }
                className="inline-flex items-center gap-1 text-[10px] text-muted hover:text-foreground"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Auto
              </button>
            )}
          </div>
          <input
            id="mld-table-name"
            type="text"
            aria-label="Nom SQL personnalisé"
            value={override?.tableName ?? ""}
            onChange={(e) =>
              updateMldTableOverride(selectedTable.sourceId, {
                tableName: e.target.value,
              })
            }
            placeholder={selectedTable.name}
            className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 font-mono text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />
        </div>

        {/* Colonnes */}
        <div className="space-y-1.5">
          <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
            Colonnes ({selectedTable.columns.length})
          </h3>
          <div className="space-y-1 rounded-lg border border-border-subtle bg-subtle p-2">
            {selectedTable.columns.map((col) => (
              <div
                key={col.id}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <span className="flex min-w-0 items-center gap-1 font-mono text-foreground">
                  {col.isPrimaryKey && (
                    <KeyRound className="h-2.5 w-2.5 shrink-0 text-merise-pk" />
                  )}
                  {col.isForeignKey && (
                    <Link2 className="h-2.5 w-2.5 shrink-0 text-merise-fk" />
                  )}
                  <span className="truncate">{col.name}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted">
                  {col.type}
                  {col.isNullable ? "?" : ""}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Clés étrangères */}
        <div className="space-y-1.5">
          <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
            Clés étrangères ({selectedTable.foreignKeys.length})
          </h3>
          {selectedTable.foreignKeys.length === 0 ? (
            <p className="text-[11px] text-muted">Aucune clé étrangère.</p>
          ) : (
            <div className="space-y-1.5">
              {selectedTable.foreignKeys.map((fk) => (
                <div
                  key={fk.name}
                  className="rounded-lg border border-border-subtle bg-subtle p-2 text-[11px]"
                >
                  <p className="font-mono font-medium text-merise-fk">
                    {fk.columns.join(", ")} → {fk.targetTableName}(
                    {fk.targetColumns.join(", ")})
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">
                    ON DELETE {fk.onDelete} · ON UPDATE {fk.onUpdate}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Index (auto + personnalisés) */}
        <div className="space-y-2">
          <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
            Index ({selectedTable.indexes.length})
          </h3>

          {selectedTable.indexes.length === 0 ? (
            <p className="text-[11px] text-muted">Aucun index sur cette table.</p>
          ) : (
            <div className="space-y-1">
              {selectedTable.indexes.map((idx) => {
                const isCustom = customIndexNames.has(idx.name);
                return (
                  <div
                    key={idx.name}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-subtle px-2 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-foreground">
                        {idx.name}
                      </p>
                      <p className="font-mono text-[10px] text-muted">
                        ({idx.columns.join(", ")})
                        {idx.isUnique ? " · UNIQUE" : ""}
                      </p>
                    </div>
                    {isCustom ? (
                      <button
                        type="button"
                        onClick={() =>
                          deleteMldCustomIndex(selectedTable.sourceId, idx.name)
                        }
                        aria-label={`Supprimer l'index ${idx.name}`}
                        className="rounded p-1 text-muted hover:bg-hover hover:text-merise-error"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[9px] font-medium text-muted">
                        Auto
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Formulaire d'ajout d'index personnalisé */}
          {selectedTable.columns.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-border-subtle bg-subtle p-2">
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Colonne à indexer"
                  value={newIndexCol || selectedTable.columns[0].name}
                  onChange={(e) => setNewIndexCol(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-border bg-elevated px-2 py-1 font-mono text-[11px] text-foreground"
                >
                  {selectedTable.columns.map((col) => (
                    <option key={col.id} value={col.name}>
                      {col.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddIndex}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-foreground hover:bg-hover"
                >
                  <Plus className="h-3 w-3 text-accent" />
                  Index
                </button>
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-secondary">
                <input
                  type="checkbox"
                  checked={newIndexUnique}
                  onChange={(e) => setNewIndexUnique(e.target.checked)}
                  className="accent-accent"
                />
                <span>Index UNIQUE</span>
              </label>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Vue globale MLD (aucune table sélectionnée)
  const fkCount = mld.tables.reduce((sum, t) => sum + t.foreignKeys.length, 0);
  const indexCount = mld.tables.reduce((sum, t) => sum + t.indexes.length, 0);
  const { mldOptions } = project;

  return (
    <div className="space-y-4">
      <h2 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
        {tr("Inspecteur MLD", "MLD Inspector")}
      </h2>

      <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border-subtle bg-subtle p-2 text-center text-[11px]">
        <div className="rounded bg-surface py-1.5">
          <div className="font-semibold text-foreground">
            {mld.tables.length}
          </div>
          <div className="text-[10px] text-muted">Tables</div>
        </div>
        <div className="rounded bg-surface py-1.5">
          <div className="font-semibold text-merise-fk">{fkCount}</div>
          <div className="text-[10px] text-muted">FK</div>
        </div>
        <div className="rounded bg-surface py-1.5">
          <div className="font-semibold text-accent">{indexCount}</div>
          <div className="text-[10px] text-muted">
            {tr("Index", "Indexes")}
          </div>
        </div>
      </div>

      {/* Options globales de dérivation */}
      <div className="space-y-2 rounded-lg border border-border-subtle bg-subtle p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
          <ListFilter className="h-3.5 w-3.5 text-accent" />
          {tr("Options de dérivation", "Derivation options")}
        </div>

        <label className="block space-y-1 text-[11px]">
          <span className="text-muted">
            {tr("ON DELETE par défaut", "Default ON DELETE")}
          </span>
          <select
            aria-label="ON DELETE par défaut MLD"
            value={mldOptions.defaultOnDelete}
            onChange={(e) =>
              updateMldOptions({
                defaultOnDelete: e.target.value as ReferentialAction,
              })
            }
            className="w-full rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground"
          >
            <option value="RESTRICT">RESTRICT</option>
            <option value="CASCADE">CASCADE</option>
            <option value="SET NULL">SET NULL</option>
            <option value="NO ACTION">NO ACTION</option>
          </select>
        </label>

        <label className="block space-y-1 text-[11px]">
          <span className="text-muted">
            {tr("ON UPDATE par défaut", "Default ON UPDATE")}
          </span>
          <select
            aria-label="ON UPDATE par défaut MLD"
            value={mldOptions.defaultOnUpdate}
            onChange={(e) =>
              updateMldOptions({
                defaultOnUpdate: e.target.value as ReferentialAction,
              })
            }
            className="w-full rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground"
          >
            <option value="CASCADE">CASCADE</option>
            <option value="RESTRICT">RESTRICT</option>
            <option value="NO ACTION">NO ACTION</option>
          </select>
        </label>

        <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-secondary">
          <input
            type="checkbox"
            checked={mldOptions.snakeCaseIdentifiers}
            onChange={(e) =>
              updateMldOptions({ snakeCaseIdentifiers: e.target.checked })
            }
            className="accent-accent"
          />
          <span>{tr("Identifiants snake_case", "snake_case identifiers")}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-secondary">
          <input
            type="checkbox"
            checked={mldOptions.autoIndexForeignKeys}
            onChange={(e) =>
              updateMldOptions({ autoIndexForeignKeys: e.target.checked })
            }
            className="accent-accent"
          />
          <span>
            {tr(
              "Indexer automatiquement les FK",
              "Automatically index foreign keys",
            )}
          </span>
        </label>
      </div>

      {/* Répertoire des tables MLD */}
      <div className="space-y-1.5">
        <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
          Tables ({mld.tables.length})
        </h3>
        <div className="space-y-1">
          {mld.tables.map((table) => (
            <button
              key={table.id}
              type="button"
              aria-label={`Table ${table.name}`}
              onClick={() => onFocusMldTable(table)}
              className="flex w-full items-center justify-between rounded-lg border border-border-subtle bg-subtle px-2.5 py-1.5 text-left transition-colors hover:border-border hover:bg-hover"
            >
              <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-foreground">
                <Table2 className="h-3 w-3 shrink-0 text-muted" />
                <span className="truncate">{table.name}</span>
              </span>
              <span className="shrink-0 text-[10px] text-muted">
                {table.columns.length} col
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
