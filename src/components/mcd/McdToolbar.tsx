import {
  CircleDot,
  GitBranch,
  LayoutGrid,
  PlusSquare,
  Redo2,
  Search,
  Undo2,
} from "lucide-react";
import type { EdgeRoutingStyle, McdAssociationStyle } from "@/store/uiStore";

interface McdToolbarProps {
  associationStyle: McdAssociationStyle;
  edgeRoutingStyle: EdgeRoutingStyle;
  onChangeAssociationStyle: (style: McdAssociationStyle) => void;
  onChangeEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
  onAddEntity: () => void;
  onAddAssociation: () => void;
  onAddInheritance: () => void;
  onAutoLayout: () => void;
  onOpenSearch: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function McdToolbar({
  associationStyle,
  edgeRoutingStyle,
  onChangeAssociationStyle,
  onChangeEdgeRoutingStyle,
  onAddEntity,
  onAddAssociation,
  onAddInheritance,
  onAutoLayout,
  onOpenSearch,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: McdToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Outils MCD"
      className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-elevated/95 p-1 shadow-float backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onAddEntity}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <PlusSquare className="h-3.5 w-3.5 text-merise-entity" />
        Entité
      </button>

      <button
        type="button"
        onClick={onAddAssociation}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <CircleDot className="h-3.5 w-3.5 text-merise-association" />
        Association
      </button>

      <button
        type="button"
        onClick={onAddInheritance}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <GitBranch className="h-3.5 w-3.5 text-merise-inheritance" />
        Héritage
      </button>

      <span className="mx-0.5 h-5 w-px bg-border-subtle" aria-hidden="true" />

      {/* Bascule Hybride Épuré / Merise strict */}
      <div
        role="group"
        aria-label="Style des associations MCD"
        className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
      >
        <button
          type="button"
          onClick={() => onChangeAssociationStyle("clean")}
          aria-pressed={associationStyle === "clean"}
          title="Lignes directes pour les associations simples, nœuds compacts pour N-N / porteuses / réflexives"
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            associationStyle === "clean"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          Épuré
        </button>
        <button
          type="button"
          onClick={() => onChangeAssociationStyle("strict")}
          aria-pressed={associationStyle === "strict"}
          title="Formalisme Merise strict : un nœud intermédiaire pour chaque association"
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            associationStyle === "strict"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          Merise strict
        </button>
      </div>

      {/* Bascule Traits Orthogonaux / Droits */}
      <div
        role="group"
        aria-label="Style des traits"
        className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
      >
        <button
          type="button"
          onClick={() => onChangeEdgeRoutingStyle("orthogonal")}
          aria-pressed={edgeRoutingStyle === "orthogonal"}
          title="Liaisons orthogonales à angles arrondis"
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            edgeRoutingStyle === "orthogonal"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          Orthogonaux
        </button>
        <button
          type="button"
          onClick={() => onChangeEdgeRoutingStyle("straight")}
          aria-pressed={edgeRoutingStyle === "straight"}
          title="Liaisons en traits parfaitement droits"
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            edgeRoutingStyle === "straight"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          Droits
        </button>
      </div>

      <span className="mx-0.5 h-5 w-px bg-border-subtle" aria-hidden="true" />

      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Annuler"
        title="Annuler (⌘Z / Ctrl+Z)"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Rétablir"
        title="Rétablir (⌘⇧Z / Ctrl+Y)"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <span className="mx-0.5 h-5 w-px bg-border-subtle" aria-hidden="true" />

      <button
        type="button"
        onClick={onAutoLayout}
        title="Réorganiser automatiquement le schéma"
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Auto-layout
      </button>

      <button
        type="button"
        onClick={onOpenSearch}
        title="Recherche rapide (⌘K / Ctrl+K)"
        className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-subtle px-2 py-1 text-xs text-secondary transition-colors hover:border-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Search className="h-3 w-3" />
        <span>Rechercher</span>
        <kbd className="rounded bg-surface px-1 font-mono text-[10px] text-muted">
          ⌘K
        </kbd>
      </button>
    </div>
  );
}
