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
  Link2,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { EdgeHandles } from "@/components/canvas/EdgeHandles";
import type { McdAssociation } from "@/core";
import { useT } from "@/lib/i18n";
import { useProjectStore } from "@/store/projectStore";
import { QuickAttributeForm } from "./QuickAttributeForm";

export interface AssociationNodeData extends Record<string, unknown> {
  association: McdAssociation;
  errorCount: number;
  warningCount: number;
}

export type AssociationFlowNode = Node<AssociationNodeData, "mcdAssociation">;

type AssocMenuPanel = "none" | "attribute" | "link";

function AssociationNodeComponent({
  data,
  selected,
}: NodeProps<AssociationFlowNode>) {
  const { tr } = useT();
  const { association, errorCount, warningCount } = data;
  const hasAttributes = association.attributes.length > 0;
  const [openPanel, setOpenPanel] = useState<AssocMenuPanel>("none");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(association.name);
  const [editingAttrId, setEditingAttrId] = useState<string | null>(null);
  const [attrDraft, setAttrDraft] = useState("");

  const entities = useProjectStore((s) => s.project.mcd.entities);
  const addAttribute = useProjectStore((s) => s.addAttribute);
  const updateAssociation = useProjectStore((s) => s.updateAssociation);
  const updateAttribute = useProjectStore((s) => s.updateAttribute);
  const addAssociationLink = useProjectStore((s) => s.addAssociationLink);
  const resetAssociationPosition = useProjectStore(
    (s) => s.resetAssociationPosition,
  );
  const deleteAssociation = useProjectStore((s) => s.deleteAssociation);

  const activePanel: AssocMenuPanel = selected ? openPanel : "none";

  const commitAssocName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== association.name) {
      updateAssociation(association.id, { name: trimmed });
    }
    setEditingName(false);
  };

  const commitAttrName = (attrId: string, previousName: string) => {
    const trimmed = attrDraft.trim();
    if (trimmed && trimmed !== previousName) {
      updateAttribute("association", association.id, attrId, { name: trimmed });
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
          aria-label={`Actions pour ${association.name}`}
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
            <Link2 className="h-3 w-3 text-merise-association" />
            {tr("Relier entité", "Link entity")}
          </button>

          {association.manualPosition && (
            <button
              type="button"
              onClick={() => resetAssociationPosition(association.id)}
              title={tr(
                "Recentrer automatiquement entre les entités",
                "Auto-center between linked entities",
              )}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-secondary hover:bg-hover hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              {tr("Recentrer", "Recenter")}
            </button>
          )}

          <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />

          <button
            type="button"
            onClick={() => deleteAssociation(association.id)}
            aria-label={`Supprimer ${association.name}`}
            title="Supprimer l'association"
            className="rounded-lg p-1 text-muted transition-colors hover:bg-hover hover:text-merise-error"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {activePanel === "attribute" && (
          <QuickAttributeForm
            allowPrimaryKey={false}
            onAdd={(partial) =>
              addAttribute("association", association.id, partial)
            }
            onClose={() => setOpenPanel("none")}
          />
        )}

        {activePanel === "link" && (
          <div className="mt-1.5 w-56 rounded-xl border border-border bg-elevated p-2 shadow-float">
            <p className="px-1.5 pb-1.5 text-[10px] font-semibold tracking-wide text-muted uppercase">
              Ajouter une patte vers…
            </p>
            <div className="max-h-44 space-y-0.5 overflow-y-auto">
              {entities.map((ent) => (
                <button
                  key={ent.id}
                  type="button"
                  onClick={() => {
                    addAssociationLink(association.id, ent.id);
                    setOpenPanel("none");
                  }}
                  className="block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
                >
                  {ent.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </NodeToolbar>

      <div
        className={`group relative overflow-hidden border bg-elevated shadow-surface transition-shadow ${
          hasAttributes
            ? "min-w-[148px] max-w-[220px] rounded-xl"
            : "min-w-[96px] max-w-[190px] rounded-full"
        } ${
          selected
            ? "border-merise-association ring-2 ring-merise-association/25"
            : "border-border hover:border-border-strong"
        }`}
      >
        {/* Filet cyan ultra-fin sur le haut si l'association porte des attributs */}
        {hasAttributes && (
          <div
            className="h-[2px] w-full"
            style={{ backgroundColor: "var(--merise-association)" }}
          />
        )}

        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            setNameDraft(association.name);
            setEditingName(true);
          }}
          className={`flex items-center justify-center gap-1.5 ${
            hasAttributes
              ? "border-b border-border-subtle px-3 py-1.5"
              : "px-3 py-1"
          }`}
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: "var(--merise-association)" }}
          />
          {editingName ? (
            <input
              type="text"
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitAssocName}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitAssocName();
                } else if (e.key === "Escape") {
                  setEditingName(false);
                }
              }}
              className="nodrag nopan w-24 rounded border border-accent bg-elevated px-1 py-0 text-[11px] font-medium text-foreground outline-none"
            />
          ) : (
            <span
              title="Double-cliquez pour renommer"
              className="truncate text-[11px] font-medium tracking-tight text-foreground"
            >
              {association.name || "Association"}
            </span>
          )}
          {errorCount > 0 && (
            <AlertCircle className="h-3 w-3 shrink-0 text-merise-error" />
          )}
          {errorCount === 0 && warningCount > 0 && (
            <AlertTriangle className="h-3 w-3 shrink-0 text-merise-warning" />
          )}
        </div>

        {hasAttributes && (
          <div className="divide-y divide-border-subtle/60 px-2.5 py-1">
            {association.attributes.map((attr) => (
              <div
                key={attr.id}
                className="flex items-center justify-between gap-2 py-0.5 text-[11px]"
              >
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
                    className="nodrag nopan w-20 rounded border border-accent bg-elevated px-1 py-0 text-[11px] text-foreground outline-none"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setAttrDraft(attr.name);
                      setEditingAttrId(attr.id);
                    }}
                    title="Double-cliquez pour renommer"
                    className="truncate text-foreground"
                  >
                    {attr.name}
                  </span>
                )}
                <span className="shrink-0 font-mono text-[10px] text-muted">
                  {attr.type}
                </span>
              </div>
            ))}
          </div>
        )}

        <EdgeHandles accentClass="after:bg-merise-association" />
      </div>
    </>
  );
}

export const AssociationNode = memo(AssociationNodeComponent);
