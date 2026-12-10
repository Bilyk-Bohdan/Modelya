import {
  CircleDot,
  GitBranch,
  Layers,
  LayoutGrid,
  PlusSquare,
  Redo2,
  Search,
  ShieldAlert,
  Undo2,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import type { EdgeRoutingStyle } from "@/store/uiStore";

interface McdToolbarProps {
  edgeRoutingStyle: EdgeRoutingStyle;
  onChangeEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
  onAddEntity: () => void;
  onAddAssociation: () => void;
  onAddConstraint: () => void;
  onAddInheritance: () => void;
  onAddGroup: () => void;
  onAutoLayout: () => void;
  onOpenSearch: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function McdToolbar({
  edgeRoutingStyle,
  onChangeEdgeRoutingStyle,
  onAddEntity,
  onAddAssociation,
  onAddConstraint,
  onAddInheritance,
  onAddGroup,
  onAutoLayout,
  onOpenSearch,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: McdToolbarProps) {
  const { tr } = useT();
  return (
    <div
      role="toolbar"
      aria-label={tr("Outils MCD", "MCD Tools")}
      className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-elevated/95 p-1 shadow-float backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onAddEntity}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <PlusSquare className="h-3.5 w-3.5 text-merise-entity" />
        {tr("Entité", "Entity")}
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
        {tr("Héritage", "Inheritance")}
      </button>

      <button
        type="button"
        onClick={onAddConstraint}
        title={tr(
          "Ajouter une contrainte logique inter-associations (XOR, OR, AND, Exclusion, Inclusion)",
          "Add a logical inter-association constraint (XOR, OR, AND, Exclusion, Inclusion)",
        )}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <ShieldAlert className="h-3.5 w-3.5 text-merise-error" />
        {tr("Logique", "Logic")}
      </button>

      <button
        type="button"
        onClick={onAddGroup}
        title={tr(
          "Ajouter une zone visuelle pour regrouper des entités",
          "Add a visual group zone around entities",
        )}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Layers className="h-3.5 w-3.5 text-accent" />
        {tr("Zone", "Group")}
      </button>

      <span className="mx-0.5 h-5 w-px bg-border-subtle" aria-hidden="true" />

      {/* Bascule Traits Orthogonaux / Droits */}
      <div
        role="group"
        aria-label={tr("Style des traits", "Edge style")}
        className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-subtle p-0.5"
      >
        <button
          type="button"
          onClick={() => onChangeEdgeRoutingStyle("orthogonal")}
          aria-pressed={edgeRoutingStyle === "orthogonal"}
          title={tr(
            "Liaisons orthogonales à angles arrondis",
            "Orthogonal connectors with rounded corners",
          )}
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
          title={tr(
            "Liaisons en traits parfaitement droits",
            "Straight line connectors",
          )}
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
            edgeRoutingStyle === "straight"
              ? "border border-border-subtle bg-active text-foreground shadow-surface"
              : "border border-transparent text-muted hover:text-foreground"
          }`}
        >
          {tr("Droits", "Straight")}
        </button>
      </div>

      <span className="mx-0.5 h-5 w-px bg-border-subtle" aria-hidden="true" />

      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label={tr("Annuler", "Undo")}
        title={tr("Annuler (⌘Z / Ctrl+Z)", "Undo (⌘Z / Ctrl+Z)")}
        className="flex h-7 w-7 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label={tr("Rétablir", "Redo")}
        title={tr("Rétablir (⌘⇧Z / Ctrl+Y)", "Redo (⌘⇧Z / Ctrl+Y)")}
        className="flex h-7 w-7 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <span className="mx-0.5 h-5 w-px bg-border-subtle" aria-hidden="true" />

      <button
        type="button"
        onClick={onAutoLayout}
        title={tr(
          "Réorganiser automatiquement le schéma",
          "Automatically arrange the diagram",
        )}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Auto-layout
      </button>

      <button
        type="button"
        onClick={onOpenSearch}
        title={tr("Recherche rapide (⌘K / Ctrl+K)", "Quick search (⌘K / Ctrl+K)")}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-subtle px-2 py-1 text-xs text-secondary transition-colors hover:border-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Search className="h-3 w-3" />
        <span>{tr("Rechercher", "Search")}</span>
        <kbd className="rounded bg-surface px-1 font-mono text-[10px] text-muted">
          ⌘K
        </kbd>
      </button>
    </div>
  );
}
