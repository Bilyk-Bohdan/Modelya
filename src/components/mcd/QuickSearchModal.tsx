import { useMemo, useState } from "react";
import {
  CircleDot,
  GitBranch,
  Layers,
  PlusSquare,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import type { McdModel, Position } from "@/core";
import { useT } from "@/lib/i18n";
import type { EditorSelection } from "@/store/projectStore";

interface SearchItem {
  selection: EditorSelection;
  label: string;
  subtitle: string;
  position: Position;
}

interface QuickSearchModalProps {
  open: boolean;
  mcd: McdModel;
  onClose: () => void;
  onSelect: (selection: EditorSelection, position: Position) => void;
}

export function QuickSearchModal({
  open,
  mcd,
  onClose,
  onSelect,
}: QuickSearchModalProps) {
  const { tr } = useT();
  const [query, setQuery] = useState("");

  const items = useMemo<SearchItem[]>(() => {
    const list: SearchItem[] = [];
    for (const entity of mcd.entities) {
      const attrs = entity.attributes.map((a) => a.name).join(", ");
      list.push({
        selection: { kind: "entity", id: entity.id },
        label: entity.name || "Entité sans nom",
        subtitle: attrs ? `Entité · ${attrs}` : "Entité",
        position: entity.position,
      });
    }
    const entityById = new Map(mcd.entities.map((e) => [e.id, e]));
    for (const assoc of mcd.associations) {
      const attrs = assoc.attributes.map((a) => a.name).join(", ");
      const linkedPositions = assoc.links
        .map((l) => entityById.get(l.entityId)?.position)
        .filter((p): p is Position => p !== undefined);
      const centerPos: Position =
        linkedPositions.length === 2
          ? {
              x: (linkedPositions[0].x + linkedPositions[1].x) / 2,
              y: (linkedPositions[0].y + linkedPositions[1].y) / 2,
            }
          : assoc.position;
      list.push({
        selection: { kind: "association", id: assoc.id },
        label: assoc.name || "Association sans nom",
        subtitle: attrs ? `Association · ${attrs}` : "Association",
        position: centerPos,
      });
    }
    for (const inh of mcd.inheritances) {
      const parent = mcd.entities.find((e) => e.id === inh.parentEntityId);
      list.push({
        selection: { kind: "inheritance", id: inh.id },
        label: `Héritage ${inh.constraint === "none" ? "Δ" : inh.constraint} (${parent?.name ?? "?"})`,
        subtitle: `${inh.childEntityIds.length} entité(s) fille(s)`,
        position: inh.position,
      });
    }
    const assocById = new Map(mcd.associations.map((a) => [a.id, a]));
    for (const cst of mcd.constraints ?? []) {
      const linkedNames = cst.associationIds
        .map((id) => assocById.get(id)?.name ?? id)
        .join(", ");
      list.push({
        selection: { kind: "constraint", id: cst.id },
        label: `Contrainte ${cst.operator}`,
        subtitle: linkedNames
          ? `Logique · ${linkedNames}`
          : "Contrainte logique",
        position: cst.position,
      });
    }
    for (const grp of mcd.groups) {
      list.push({
        selection: { kind: "group", id: grp.id },
        label: grp.name || "Zone sans nom",
        subtitle: "Zone visuelle",
        position: grp.position,
      });
    }
    return list;
  }, [mcd]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q),
    );
  }, [items, query]);

  if (!open) return null;

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  const handlePick = (item: SearchItem) => {
    onSelect(item.selection, item.position);
    handleClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recherche rapide dans le schéma"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-20 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-elevated shadow-float">
        <div className="flex items-center gap-2.5 border-b border-border-subtle px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                handleClose();
              } else if (e.key === "Enter" && filtered[0]) {
                e.preventDefault();
                handlePick(filtered[0]);
              }
            }}
            placeholder={tr(
              "Rechercher une entité, un attribut, une association…",
              "Search an entity, attribute, association…",
            )}
            className="w-full bg-transparent text-xs text-foreground placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label={tr("Fermer la recherche", "Close search")}
            className="rounded p-1 text-muted hover:bg-hover hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted">
              {tr(
                "Aucun élément correspondant dans le MCD.",
                "No matching element in the MCD.",
              )}
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={`${item.selection.kind}:${item.selection.id}`}
                type="button"
                onClick={() => handlePick(item)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
              >
                {item.selection.kind === "entity" ? (
                  <PlusSquare className="h-3.5 w-3.5 shrink-0 text-merise-entity" />
                ) : item.selection.kind === "association" ? (
                  <CircleDot className="h-3.5 w-3.5 shrink-0 text-merise-association" />
                ) : item.selection.kind === "constraint" ? (
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-merise-error" />
                ) : item.selection.kind === "group" ? (
                  <Layers className="h-3.5 w-3.5 shrink-0 text-accent" />
                ) : (
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-merise-inheritance" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
