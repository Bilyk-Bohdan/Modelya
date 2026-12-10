import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CircleDot,
  GitBranch,
  Layers,
  LayoutGrid,
  Link2,
  PlusSquare,
  Redo2,
  Search,
  ShieldAlert,
  Undo2,
} from "lucide-react";
import type { LogicalConstraintOperator } from "@/core";
import { useT } from "@/lib/i18n";
import type { EdgeRoutingStyle } from "@/store/uiStore";

interface McdToolbarProps {
  edgeRoutingStyle: EdgeRoutingStyle;
  linkModeActive: boolean;
  onChangeEdgeRoutingStyle: (routing: EdgeRoutingStyle) => void;
  onToggleLinkMode: () => void;
  onAddEntity: () => void;
  onAddAssociation: () => void;
  onAddConstraint: (operator: LogicalConstraintOperator) => void;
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
  linkModeActive,
  onChangeEdgeRoutingStyle,
  onToggleLinkMode,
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
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const connectorsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!connectorsOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (
        connectorsRef.current &&
        !connectorsRef.current.contains(event.target as Node)
      ) {
        setConnectorsOpen(false);
      }
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConnectorsOpen(false);
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEscape);
    };
  }, [connectorsOpen]);

  const connectorOptions: Array<{
    operator: LogicalConstraintOperator;
    badge: string;
    title: string;
    desc: string;
  }> = [
    {
      operator: "XOR",
      badge: "XOR",
      title: tr("OU exclusif", "Exclusive OR"),
      desc: tr("Exactement une association active", "Exactly one association active"),
    },
    {
      operator: "OR",
      badge: "OR",
      title: tr("OU inclusif (Totalité)", "Inclusive OR (Totality)"),
      desc: tr("Au moins une association active", "At least one association active"),
    },
    {
      operator: "AND",
      badge: "AND",
      title: tr("ET simultané", "Simultaneous AND"),
      desc: tr("Toutes actives ensemble (tout ou rien)", "All active together (all or none)"),
    },
    {
      operator: "EXCLUSION",
      badge: "EXCL",
      title: tr("Exclusion mutuelle", "Mutual exclusion"),
      desc: tr("Au plus une association active", "At most one association active"),
    },
    {
      operator: "INCLUSION",
      badge: "⇒",
      title: tr("Inclusion (Implication)", "Inclusion (Implication)"),
      desc: tr("L'association source implique la cible", "Source association implies target"),
    },
  ];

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
        onClick={onToggleLinkMode}
        aria-pressed={linkModeActive}
        title={tr(
          "Relier deux entités en 2 clics (raccourci L)",
          "Link two entities in 2 clicks (shortcut L)",
        )}
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
          linkModeActive
            ? "border border-merise-association/50 bg-merise-association/15 text-merise-association shadow-surface"
            : "text-foreground hover:bg-hover"
        }`}
      >
        <Link2 className="h-3.5 w-3.5 text-merise-association" />
        {tr("Relier", "Link")}
      </button>

      <button
        type="button"
        onClick={onAddInheritance}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <GitBranch className="h-3.5 w-3.5 text-merise-inheritance" />
        {tr("Héritage", "Inheritance")}
      </button>

      {/* Menu déroulant Connecteurs logiques */}
      <div ref={connectorsRef} className="relative">
        <button
          type="button"
          onClick={() => setConnectorsOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={connectorsOpen}
          title={tr(
            "Ajouter un connecteur logique inter-associations (XOR, OR, AND, EXCL, ⇒)",
            "Add a logical inter-association connector (XOR, OR, AND, EXCL, ⇒)",
          )}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
            connectorsOpen
              ? "bg-active text-foreground"
              : "text-foreground hover:bg-hover"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-merise-error" />
          <span>{tr("Connecteurs logiques", "Logical connectors")}</span>
          <ChevronDown className="h-3 w-3 text-muted" />
        </button>

        {connectorsOpen && (
          <div
            role="menu"
            aria-label={tr(
              "Choisir un connecteur logique",
              "Choose a logical connector",
            )}
            className="absolute top-full left-0 z-50 mt-1.5 w-64 rounded-xl border border-border bg-elevated p-1 shadow-float"
          >
            {connectorOptions.map((item) => (
              <button
                key={item.operator}
                type="button"
                role="menuitem"
                onClick={() => {
                  setConnectorsOpen(false);
                  onAddConstraint(item.operator);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-hover"
              >
                <span className="inline-flex w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-merise-error/65 bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-merise-error">
                  {item.badge}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-foreground">
                    {item.title}
                  </div>
                  <div className="truncate text-[10px] text-muted">
                    {item.desc}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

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
          "Réorganiser intelligemment le schéma par connexions",
          "Intelligently arrange the diagram by connections",
        )}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Auto-layout
      </button>

      <button
        type="button"
        onClick={onOpenSearch}
        title={tr(
          "Recherche rapide (⌘K / Ctrl+K)",
          "Quick search (⌘K / Ctrl+K)",
        )}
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
