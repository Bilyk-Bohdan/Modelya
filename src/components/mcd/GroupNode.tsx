import { memo, useState } from "react";
import {
  NodeResizer,
  NodeToolbar,
  Position,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { Trash2 } from "lucide-react";
import {
  MODELYA_PALETTE,
  resolveSwatchColors,
  type McdGroup,
} from "@/core";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";

export interface GroupNodeData extends Record<string, unknown> {
  group: McdGroup;
}

export type GroupFlowNode = Node<GroupNodeData, "mcdGroup">;

function GroupNodeComponent({ data, selected }: NodeProps<GroupFlowNode>) {
  const { group } = data;
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const updateGroup = useProjectStore((s) => s.updateGroup);
  const resizeGroup = useProjectStore((s) => s.resizeGroup);
  const deleteGroup = useProjectStore((s) => s.deleteGroup);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(group.name);

  const swatch =
    resolveSwatchColors(group.color ?? "indigo", resolvedTheme) ??
    resolveSwatchColors("indigo", resolvedTheme)!;

  const startEditing = () => {
    setTitleDraft(group.name);
    setEditingTitle(true);
  };

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== group.name) {
      updateGroup(group.id, { name: trimmed });
    }
    setEditingTitle(false);
  };

  return (
    <>
      <NodeResizer
        isVisible={selected}
        minWidth={200}
        minHeight={130}
        color={swatch.accent}
        handleStyle={{
          width: 9,
          height: 9,
          borderRadius: 3,
          borderWidth: 1.5,
        }}
        onResize={(_evt, params) => {
          resizeGroup(
            group.id,
            { x: Math.round(params.x), y: Math.round(params.y) },
            params.width,
            params.height,
            false,
          );
        }}
        onResizeEnd={(_evt, params) => {
          resizeGroup(
            group.id,
            { x: Math.round(params.x), y: Math.round(params.y) },
            params.width,
            params.height,
            true,
          );
        }}
      />

      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        offset={8}
        className="nodrag nopan"
      >
        <div
          role="toolbar"
          aria-label={`Actions pour la zone ${group.name}`}
          className="flex items-center gap-1.5 rounded-xl border border-border bg-elevated/95 px-2 py-1 shadow-float backdrop-blur-md"
        >
          <div className="flex items-center gap-1">
            {MODELYA_PALETTE.map((token) => {
              const colorHex =
                resolvedTheme === "dark" ? token.darkAccent : token.lightAccent;
              const isActive = (group.color ?? "indigo") === token.id;
              return (
                <button
                  key={token.id}
                  type="button"
                  title={token.label}
                  aria-label={`Couleur ${token.label}`}
                  onClick={() => updateGroup(group.id, { color: token.id })}
                  className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${
                    isActive
                      ? "ring-2 ring-foreground ring-offset-1 ring-offset-elevated"
                      : ""
                  }`}
                  style={{ backgroundColor: colorHex }}
                />
              );
            })}
          </div>

          <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />

          <button
            type="button"
            onClick={() => deleteGroup(group.id)}
            aria-label={`Supprimer la zone ${group.name}`}
            title="Supprimer la zone (conserve les entités)"
            className="rounded-lg p-1 text-muted transition-colors hover:bg-hover hover:text-merise-error"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </NodeToolbar>

      <div
        className="h-full w-full rounded-2xl border-2 border-dashed transition-colors"
        style={{
          backgroundColor: swatch.soft,
          borderColor: selected ? swatch.accent : swatch.border,
        }}
      >
        {/* Bandeau de titre en haut de la zone */}
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            startEditing();
          }}
          className="inline-flex max-w-[90%] items-center gap-1.5 rounded-br-xl rounded-tl-[14px] px-3 py-1"
          style={{
            backgroundColor: selected ? swatch.border : "transparent",
          }}
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: swatch.accent }}
          />
          {editingTitle ? (
            <input
              type="text"
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitTitle();
                } else if (e.key === "Escape") {
                  setEditingTitle(false);
                }
              }}
              className="nodrag nopan w-40 rounded border border-border-strong bg-elevated px-1.5 py-0.5 text-[11px] font-semibold text-foreground outline-none"
            />
          ) : (
            <span
              title="Double-cliquez pour renommer la zone"
              className="truncate text-[11px] font-semibold tracking-tight select-none"
              style={{ color: swatch.accent }}
            >
              {group.name || "Zone"}
            </span>
          )}
        </div>
      </div>
    </>
  );
}

export const GroupNode = memo(GroupNodeComponent);
