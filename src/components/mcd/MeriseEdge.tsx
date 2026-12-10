import { memo, useEffect, useRef, useState } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Position,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import type { Cardinality } from "@/core";
import { useT } from "@/lib/i18n";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";

export interface MeriseEdgeData extends Record<string, unknown> {
  kind:
    | "association-link"
    | "inheritance-parent"
    | "inheritance-child"
    | "constraint-link";
  linkId?: string;
  cardinality?: Cardinality;
  cardinalityLabel?: string;
  role?: string;
  isRelativeIdentifier?: boolean;
  isInclusionTarget?: boolean;
  /** Offset along the source node border (px) when multiple edges share the same side */
  sourceBorderOffset?: number;
  /** Offset along the target node border (px) when multiple edges share the same side */
  targetBorderOffset?: number;
  ownerKind: "association" | "inheritance" | "constraint";
  ownerId: string;
}

export type MeriseFlowEdge = Edge<MeriseEdgeData, "meriseEdge">;

const CARDINALITY_PRESETS: Array<{ label: string; value: Cardinality }> = [
  { label: "0,1", value: { min: "0", max: "1" } },
  { label: "1,1", value: { min: "1", max: "1" } },
  { label: "0,n", value: { min: "0", max: "n" } },
  { label: "1,n", value: { min: "1", max: "n" } },
];

function anchorAlongHandle(
  x: number,
  y: number,
  position: Position,
  distance: number,
): { x: number; y: number } {
  switch (position) {
    case Position.Left:
      return { x: x - distance, y };
    case Position.Right:
      return { x: x + distance, y };
    case Position.Top:
      return { x, y: y - distance };
    case Position.Bottom:
      return { x, y: y + distance };
  }
}

function shiftAlongBorder(
  x: number,
  y: number,
  position: Position,
  shift: number,
): { x: number; y: number } {
  if (shift === 0) return { x, y };
  if (position === Position.Top || position === Position.Bottom) {
    return { x: x + shift, y };
  }
  return { x, y: y + shift };
}

function MeriseEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  markerEnd,
  data,
}: EdgeProps<MeriseFlowEdge>) {
  const { tr } = useT();
  const edgeRoutingStyle = useUiStore((state) => state.edgeRoutingStyle);
  const updateAssociationLink = useProjectStore((s) => s.updateAssociationLink);
  const setSelection = useProjectStore((s) => s.setSelection);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPopoverOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen]);

  const srcShift = data?.sourceBorderOffset ?? 0;
  const tgtShift = data?.targetBorderOffset ?? 0;

  const src = shiftAlongBorder(sourceX, sourceY, sourcePosition, srcShift);
  const tgt = shiftAlongBorder(targetX, targetY, targetPosition, tgtShift);

  let edgePath: string;
  let cardPos: { x: number; y: number };

  if (edgeRoutingStyle === "straight") {
    const dx = tgt.x - src.x;
    const dy = tgt.y - src.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    edgePath = `M ${src.x} ${src.y} L ${tgt.x} ${tgt.y}`;
    const cardDist = Math.min(28, len * 0.34);
    cardPos = { x: src.x + ux * cardDist, y: src.y + uy * cardDist };
  } else {
    const stepOffset = 28 + Math.min(18, Math.abs(srcShift) * 0.25);

    const [path] = getSmoothStepPath({
      sourceX: src.x,
      sourceY: src.y,
      sourcePosition,
      targetX: tgt.x,
      targetY: tgt.y,
      targetPosition,
      borderRadius: 12,
      offset: stepOffset,
    });
    edgePath = path;
    cardPos = anchorAlongHandle(src.x, src.y, sourcePosition, 24);
  }

  const isInheritance =
    data?.kind === "inheritance-parent" || data?.kind === "inheritance-child";
  const isConstraint = data?.kind === "constraint-link";
  const isRelative = Boolean(data?.isRelativeIdentifier);

  const strokeColor = selected
    ? "var(--accent)"
    : isConstraint
      ? "var(--merise-error)"
      : isInheritance
        ? "var(--merise-inheritance)"
        : isRelative
          ? "var(--merise-pk)"
          : "var(--text-muted)";

  const dashArray = isConstraint
    ? "6 4"
    : data?.kind === "inheritance-child"
      ? "5 4"
      : undefined;

  const canEditCardinality =
    data?.kind === "association-link" &&
    Boolean(data.ownerId) &&
    Boolean(data.linkId);
  const currentCard = data?.cardinality ?? { min: "0", max: "n" };

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={18}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2 : isConstraint || isInheritance ? 1.6 : 1.4,
          strokeDasharray: dashArray,
        }}
      />

      {data?.kind === "association-link" && data.cardinalityLabel && (
        <EdgeLabelRenderer>
          <div
            ref={popoverRef}
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${cardPos.x}px,${cardPos.y}px)`,
              pointerEvents: "all",
              zIndex: popoverOpen ? 60 : undefined,
            }}
            className="nodrag nopan relative flex flex-col items-center gap-0.5"
          >
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (!canEditCardinality) return;
                setSelection({ kind: "association", id: data.ownerId });
                setPopoverOpen((prev) => !prev);
              }}
              aria-label={tr(
                `Modifier la cardinalité ${data.cardinalityLabel}`,
                `Edit cardinality ${data.cardinalityLabel}`,
              )}
              aria-expanded={popoverOpen}
              title={tr(
                "Cliquez pour modifier la cardinalité",
                "Click to change cardinality",
              )}
              className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[11px] leading-none font-semibold ring-2 ring-canvas shadow-surface transition-transform hover:scale-105 hover:border-accent ${
                isRelative
                  ? "border-merise-pk/60 bg-elevated text-merise-pk underline decoration-merise-pk underline-offset-2"
                  : selected || popoverOpen
                    ? "border-accent bg-elevated text-accent"
                    : "border-border bg-elevated text-foreground"
              }`}
            >
              {isRelative
                ? `(${data.cardinalityLabel})`
                : data.cardinalityLabel}
            </button>

            {data.role && (
              <span className="pointer-events-none rounded bg-canvas px-1 py-px text-[9.5px] font-medium text-secondary ring-1 ring-canvas">
                {data.role}
              </span>
            )}

            {popoverOpen && canEditCardinality && data.linkId && (
              <div
                role="dialog"
                aria-label={tr("Choisir la cardinalité", "Pick cardinality")}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-full left-1/2 z-50 mt-1.5 w-44 -translate-x-1/2 space-y-2 rounded-xl border border-border bg-elevated p-2 shadow-float"
              >
                <div className="grid grid-cols-4 gap-1">
                  {CARDINALITY_PRESETS.map((preset) => {
                    const isMatch =
                      currentCard.min === preset.value.min &&
                      currentCard.max === preset.value.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          updateAssociationLink(data.ownerId, data.linkId!, {
                            cardinality: { ...preset.value },
                          });
                          setPopoverOpen(false);
                        }}
                        className={`rounded-md px-1 py-1 font-mono text-[11px] font-semibold transition-colors ${
                          isMatch
                            ? "border border-accent-border bg-accent-soft text-accent"
                            : "border border-border-subtle bg-subtle text-foreground hover:border-border hover:bg-hover"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Saisie personnalisée min, max */}
                <div className="flex items-center justify-center gap-1">
                  <input
                    type="text"
                    aria-label={tr("Min", "Min")}
                    value={currentCard.min}
                    onChange={(e) =>
                      updateAssociationLink(data.ownerId, data.linkId!, {
                        cardinality: { ...currentCard, min: e.target.value },
                      })
                    }
                    className="w-11 rounded border border-border bg-surface px-1.5 py-0.5 text-center font-mono text-[11px] text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                  />
                  <span className="text-xs text-muted">,</span>
                  <input
                    type="text"
                    aria-label={tr("Max", "Max")}
                    value={currentCard.max}
                    onChange={(e) =>
                      updateAssociationLink(data.ownerId, data.linkId!, {
                        cardinality: { ...currentCard, max: e.target.value },
                      })
                    }
                    className="w-11 rounded border border-border bg-surface px-1.5 py-0.5 text-center font-mono text-[11px] text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 text-[10.5px] text-secondary">
                  <input
                    type="checkbox"
                    checked={isRelative}
                    onChange={(e) =>
                      updateAssociationLink(data.ownerId, data.linkId!, {
                        isRelativeIdentifier: e.target.checked,
                        ...(e.target.checked
                          ? { cardinality: { min: "1", max: "1" } }
                          : {}),
                      })
                    }
                    className="accent-accent"
                  />
                  <span>{tr("Identifiant relatif", "Relative ID")}</span>
                </label>
              </div>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const MeriseEdge = memo(MeriseEdgeComponent);
