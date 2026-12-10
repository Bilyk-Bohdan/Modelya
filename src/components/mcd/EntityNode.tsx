import { memo, useState } from "react";
import {
  NodeToolbar,
  Position,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlertCircle,
  AlertTriangle,
  CircleDot,
  GitBranch,
  KeyRound,
  Palette,
  Plus,
  Trash2,
} from "lucide-react";
import { EdgeHandles } from "@/components/canvas/EdgeHandles";
import {
  MODELYA_PALETTE,
  resolveSwatchColors,
  type McdAttribute,
  type McdEntity,
} from "@/core";
import { useT } from "@/lib/i18n";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";
import { QuickAttributeForm } from "./QuickAttributeForm";

export interface EntityNodeData extends Record<string, unknown> {
  entity: McdEntity;
  errorCount: number;
  warningCount: number;
  isWeakEntity: boolean;
  isLinkSource?: boolean;
}

export type EntityFlowNode = Node<EntityNodeData, "mcdEntity">;

function formatAttrType(attr: McdAttribute): string {
  if (attr.type === "DECIMAL" && (attr.length || attr.scale)) {
    return `DECIMAL(${attr.length ?? 10},${attr.scale ?? 2})`;
  }
  if ((attr.type === "VARCHAR" || attr.type === "CHAR") && attr.length) {
    return `${attr.type}(${attr.length})`;
  }
  return attr.type;
}

type EntityMenuPanel = "none" | "attribute" | "link" | "color";

function EntityNodeComponent({ data, selected }: NodeProps<EntityFlowNode>) {
  const { tr } = useT();
  const { entity, errorCount, warningCount, isWeakEntity, isLinkSource } = data;
  const [openPanel, setOpenPanel] = useState<EntityMenuPanel>("none");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(entity.name);
  const [editingAttrId, setEditingAttrId] = useState<string | null>(null);
  const [attrDraft, setAttrDraft] = useState("");

  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const entities = useProjectStore((s) => s.project.mcd.entities);
  const addAttribute = useProjectStore((s) => s.addAttribute);
  const updateEntity = useProjectStore((s) => s.updateEntity);
  const updateAttribute = useProjectStore((s) => s.updateAttribute);
  const connectCanvasNodes = useProjectStore((s) => s.connectCanvasNodes);
  const addInheritance = useProjectStore((s) => s.addInheritance);
  const deleteEntity = useProjectStore((s) => s.deleteEntity);

  const activePanel: EntityMenuPanel = selected ? openPanel : "none";
  const swatch = resolveSwatchColors(entity.color, resolvedTheme);

  const commitEntityName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== entity.name) {
      updateEntity(entity.id, { name: trimmed });
    }
    setEditingName(false);
  };

  const commitAttrName = (attrId: string, previousName: string) => {
    const trimmed = attrDraft.trim();
    if (trimmed && trimmed !== previousName) {
      updateAttribute("entity", entity.id, attrId, { name: trimmed });
    }
    setEditingAttrId(null);
  };

  return (
    <>
      <NodeToolbar
        isVisible={selected}
        position={Position.Bottom}
        offset={10}
        className="nodrag nopan flex flex-col items-center"
      >
        <div
          role="toolbar"
          aria-label={`Actions pour ${entity.name}`}
          className="flex items-center gap-1 rounded-xl border border-border bg-elevated/95 p-1 shadow-float backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() =>
              setOpenPanel((prev) =>
                prev === "attribute" ? "none" : "attribute",
              )
            }
            aria-pressed={activePanel === "attribute"}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
              activePanel === "attribute"
                ? "bg-accent text-accent-foreground"
                : "text-foreground hover:bg-hover"
            }`}
          >
            <Plus className="h-3 w-3" />
            {tr("Attribut", "Attribute")}
          </button>

          <button
            type="button"
            onClick={() =>
              setOpenPanel((prev) => (prev === "link" ? "none" : "link"))
            }
            aria-pressed={activePanel === "link"}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
              activePanel === "link"
                ? "bg-active text-foreground"
                : "text-secondary hover:bg-hover hover:text-foreground"
            }`}
          >
            <CircleDot className="h-3 w-3 text-merise-association" />
            {tr("Relier", "Link")}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenPanel("none");
              addInheritance({
                x: entity.position.x + 90,
                y: entity.position.y + 185,
              });
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
          >
            <GitBranch className="h-3 w-3 text-merise-inheritance" />
            {tr("Héritage", "Inheritance")}
          </button>

          <button
            type="button"
            onClick={() =>
              setOpenPanel((prev) => (prev === "color" ? "none" : "color"))
            }
            aria-pressed={activePanel === "color"}
            aria-label={`Couleur de ${entity.name}`}
            title="Changer la couleur d'en-tête"
            className={`rounded-lg p-1 transition-colors ${
              activePanel === "color"
                ? "bg-active text-foreground"
                : "text-secondary hover:bg-hover hover:text-foreground"
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
          </button>

          <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />

          <button
            type="button"
            onClick={() => deleteEntity(entity.id)}
            aria-label={`Supprimer ${entity.name}`}
            title="Supprimer l'entité"
            className="rounded-lg p-1 text-muted transition-colors hover:bg-hover hover:text-merise-error"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Formulaire inline : Ajouter un attribut */}
        {activePanel === "attribute" && (
          <QuickAttributeForm
            allowPrimaryKey
            onAdd={(partial) => addAttribute("entity", entity.id, partial)}
            onClose={() => setOpenPanel("none")}
          />
        )}

        {/* Sous-menu inline : Relier à une autre entité (ou réflexive) */}
        {activePanel === "link" && (
          <div className="mt-1.5 w-60 rounded-xl border border-border bg-elevated p-2 shadow-float">
            <p className="px-1.5 pb-1.5 text-[10px] font-semibold tracking-wide text-muted uppercase">
              {tr("Créer une association avec…", "Create association with…")}
            </p>
            <div className="max-h-44 space-y-0.5 overflow-y-auto">
              {entities.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => {
                    connectCanvasNodes(
                      `entity:${entity.id}`,
                      `entity:${target.id}`,
                    );
                    setOpenPanel("none");
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
                >
                  <span className="truncate">{target.name}</span>
                  {target.id === entity.id && (
                    <span className="text-[10px] text-muted">Réflexive</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Sous-menu inline : Palette 6 couleurs */}
        {activePanel === "color" && (
          <div className="mt-1.5 flex items-center gap-1.5 rounded-xl border border-border bg-elevated px-2.5 py-2 shadow-float">
            <button
              type="button"
              title="Par défaut"
              aria-label="Couleur par défaut"
              onClick={() => {
                updateEntity(entity.id, { color: undefined });
                setOpenPanel("none");
              }}
              className={`h-4 w-4 rounded-full border border-border-strong bg-subtle transition-transform hover:scale-110 ${
                !entity.color
                  ? "ring-2 ring-foreground ring-offset-1 ring-offset-elevated"
                  : ""
              }`}
            />
            {MODELYA_PALETTE.map((token) => {
              const hex =
                resolvedTheme === "dark" ? token.darkAccent : token.lightAccent;
              const isActive = entity.color === token.id;
              return (
                <button
                  key={token.id}
                  type="button"
                  title={token.label}
                  aria-label={`Couleur ${token.label}`}
                  onClick={() => {
                    updateEntity(entity.id, { color: token.id });
                    setOpenPanel("none");
                  }}
                  className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${
                    isActive
                      ? "ring-2 ring-foreground ring-offset-1 ring-offset-elevated"
                      : ""
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        )}
      </NodeToolbar>

      <div
        className={`group min-w-[200px] max-w-[270px] overflow-hidden rounded-xl border bg-elevated shadow-float transition-shadow ${
          isLinkSource
            ? "border-merise-association ring-2 ring-merise-association/50"
            : selected
              ? "border-merise-entity ring-2 ring-merise-entity/30"
              : "border-border hover:border-border-strong"
        }`}
      >
        {/* En-tête Entité */}
        <div
          className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2"
          style={{
            backgroundColor: swatch ? swatch.soft : "var(--merise-entity-soft)",
          }}
        >
          <div
            className="flex min-w-0 flex-1 items-center gap-1.5"
            onDoubleClick={(e) => {
              e.stopPropagation();
              setNameDraft(entity.name);
              setEditingName(true);
            }}
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: swatch
                  ? swatch.accent
                  : "var(--merise-entity)",
              }}
            />
            {editingName ? (
              <input
                type="text"
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={commitEntityName}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitEntityName();
                  } else if (e.key === "Escape") {
                    setEditingName(false);
                  }
                }}
                className="nodrag nopan w-full min-w-0 rounded border border-accent bg-elevated px-1 py-0.5 text-xs font-semibold text-foreground outline-none"
              />
            ) : (
              <span
                title="Double-cliquez pour renommer"
                className="truncate text-xs font-semibold tracking-tight text-foreground"
              >
                {entity.name || "Sans nom"}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {isWeakEntity && (
              <span
                title="Entité faible (identifiant relatif)"
                className="rounded px-1 py-0.5 text-[9px] font-semibold tracking-wide text-merise-pk uppercase"
                style={{ backgroundColor: "var(--merise-pk-soft)" }}
              >
                Rel
              </span>
            )}
            {errorCount > 0 && (
              <span
                title={`${errorCount} erreur(s) Merise`}
                className="text-merise-error"
              >
                <AlertCircle className="h-3.5 w-3.5" />
              </span>
            )}
            {errorCount === 0 && warningCount > 0 && (
              <span
                title={`${warningCount} avertissement(s)`}
                className="text-merise-warning"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        </div>

        {/* Attributs */}
        <div className="divide-y divide-border-subtle/60 px-2.5 py-1.5">
          {entity.attributes.length === 0 ? (
            <p className="py-1 text-[11px] italic text-muted">
              {tr("Aucun attribut", "No attributes")}
            </p>
          ) : (
            entity.attributes.map((attr) => (
              <div
                key={attr.id}
                className="flex items-center justify-between gap-2.5 py-1 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {attr.isPrimaryKey ? (
                    <KeyRound
                      aria-label="Clé primaire"
                      className="h-3 w-3 shrink-0 text-merise-pk"
                    />
                  ) : (
                    <span className="inline-block h-3 w-3 shrink-0" />
                  )}
                  {editingAttrId === attr.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={attrDraft}
                      onChange={(e) => setAttrDraft(e.target.value)}
                      onBlur={() => commitAttrName(attr.id, attr.name)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitAttrName(attr.id, attr.name);
                        } else if (e.key === "Escape") {
                          setEditingAttrId(null);
                        }
                      }}
                      className="nodrag nopan w-24 rounded border border-accent bg-elevated px-1 py-0 text-[11px] text-foreground outline-none"
                    />
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setAttrDraft(attr.name);
                        setEditingAttrId(attr.id);
                      }}
                      title="Double-cliquez pour renommer"
                      className={`truncate ${
                        attr.isPrimaryKey
                          ? "font-semibold text-foreground underline decoration-merise-pk/70 underline-offset-2"
                          : "text-foreground"
                      }`}
                    >
                      {attr.name || "attribut"}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <span className="font-mono text-[10px] text-muted">
                    {formatAttrType(attr)}
                  </span>
                  {!attr.isPrimaryKey && attr.isUnique && (
                    <span
                      title="Unique"
                      className="rounded bg-subtle px-1 text-[9px] font-medium text-secondary"
                    >
                      Unique
                    </span>
                  )}
                  {!attr.isPrimaryKey && attr.isNullable && (
                    <span className="text-[10px] text-muted" title="Nullable">
                      ?
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <EdgeHandles accentClass="after:bg-merise-entity" />
      </div>
    </>
  );
}

export const EntityNode = memo(EntityNodeComponent);
