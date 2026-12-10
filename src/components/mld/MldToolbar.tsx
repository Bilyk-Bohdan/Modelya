import { Code2, LayoutGrid, RotateCcw } from "lucide-react";
import type { FkNamingConvention, InheritanceStrategy } from "@/core";
import { useT } from "@/lib/i18n";
import type { EdgeRoutingStyle } from "@/store/uiStore";

export type MldDisplayMode = "split" | "graph" | "text";

interface MldToolbarProps {
  displayMode: MldDisplayMode;
  inheritanceStrategy: InheritanceStrategy;
  fkNamingConvention: FkNamingConvention;
  edgeRoutingStyle: EdgeRoutingStyle;
  tableCount: number;
  hasCustomPositions: boolean;
  onChangeDisplayMode: (mode: MldDisplayMode) => void;
  onChangeInheritance: (strategy: InheritanceStrategy) => void;
  onChangeFkNaming: (convention: FkNamingConvention) => void;
  onChangeEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
  onAutoLayout: () => void;
  onResetPositions: () => void;
  onOpenSql: () => void;
}

export function MldToolbar({
  displayMode,
  inheritanceStrategy,
  fkNamingConvention,
  edgeRoutingStyle,
  tableCount,
  hasCustomPositions,
  onChangeDisplayMode,
  onChangeInheritance,
  onChangeFkNaming,
  onChangeEdgeRoutingStyle,
  onAutoLayout,
  onResetPositions,
  onOpenSql,
}: MldToolbarProps) {
  const { tr } = useT();
  return (
    <div
      role="toolbar"
      aria-label={tr("Outils MLD", "MLD Tools")}
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-elevated/95 p-1.5 shadow-float backdrop-blur-md"
    >
      <span className="rounded-md bg-subtle px-2 py-1 text-[11px] font-medium text-secondary">
        {tableCount} table{tableCount > 1 ? "s" : ""}
      </span>

      {/* Bascule Mixte / Schéma / Texte */}
      <div
        role="group"
        aria-label={tr("Mode d'affichage MLD", "MLD display mode")}
        className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
      >
        {(
          [
            { id: "split", label: tr("Mixte", "Split") },
            { id: "graph", label: tr("Schéma", "Diagram") },
            { id: "text", label: tr("Texte", "Text") },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChangeDisplayMode(opt.id)}
            aria-pressed={displayMode === opt.id}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              displayMode === opt.id
                ? "border border-border-subtle bg-active text-foreground shadow-surface"
                : "border border-transparent text-muted hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <span className="h-5 w-px bg-border-subtle" aria-hidden="true" />

      <label className="flex items-center gap-1.5 px-1 text-[11px] text-muted">
        <span>{tr("Héritage", "Inheritance")}</span>
        <select
          aria-label={tr("Stratégie d'héritage MLD", "MLD inheritance strategy")}
          value={inheritanceStrategy}
          onChange={(e) =>
            onChangeInheritance(e.target.value as InheritanceStrategy)
          }
          className="rounded-md border border-border bg-surface px-1.5 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <option value="joined">Joined</option>
          <option value="single_table">Single Table</option>
          <option value="table_per_class">Table per Class</option>
        </select>
      </label>

      <label className="hidden items-center gap-1.5 px-1 text-[11px] text-muted sm:flex">
        <span>FK</span>
        <select
          aria-label={tr("Nommage des clés étrangères MLD", "MLD foreign key naming")}
          value={fkNamingConvention}
          onChange={(e) =>
            onChangeFkNaming(e.target.value as FkNamingConvention)
          }
          className="rounded-md border border-border bg-surface px-1.5 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <option value="role_or_entity_id">
            {tr("rôle / entité_id", "role / entity_id")}
          </option>
          <option value="entity_id">{tr("entité_id", "entity_id")}</option>
          <option value="id_entity">{tr("id_entité", "id_entity")}</option>
        </select>
      </label>

      <span className="h-5 w-px bg-border-subtle" aria-hidden="true" />

      <div
        role="group"
        aria-label={tr("Style des traits MLD", "MLD edge style")}
        className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
      >
        <button
          type="button"
          onClick={() => onChangeEdgeRoutingStyle("orthogonal")}
          aria-pressed={edgeRoutingStyle === "orthogonal"}
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            edgeRoutingStyle === "orthogonal"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          {tr("Orthogonaux", "Orthogonal")}
        </button>
        <button
          type="button"
          onClick={() => onChangeEdgeRoutingStyle("straight")}
          aria-pressed={edgeRoutingStyle === "straight"}
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            edgeRoutingStyle === "straight"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          {tr("Droits", "Straight")}
        </button>
      </div>

      <span className="h-5 w-px bg-border-subtle" aria-hidden="true" />

      <button
        type="button"
        onClick={onAutoLayout}
        title={tr(
          "Organiser automatiquement les tables MLD par dépendances",
          "Automatically arrange MLD tables by dependencies",
        )}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Auto-layout
      </button>

      {hasCustomPositions && (
        <button
          type="button"
          onClick={onResetPositions}
          title={tr(
            "Réaligner les tables MLD sur les positions du MCD",
            "Reset MLD table positions to match MCD",
          )}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {tr("Réinitialiser", "Reset")}
        </button>
      )}

      <button
        type="button"
        onClick={onOpenSql}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Code2 className="h-3.5 w-3.5" />
        {tr("Voir SQL", "View SQL")}
      </button>
    </div>
  );
}
