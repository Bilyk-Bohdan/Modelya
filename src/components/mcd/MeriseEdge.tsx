import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Position,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import { useUiStore } from "@/store/uiStore";

export interface MeriseEdgeData extends Record<string, unknown> {
  kind:
    | "association-link"
    | "inheritance-parent"
    | "inheritance-child"
    | "constraint-link";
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
  const edgeRoutingStyle = useUiStore((state) => state.edgeRoutingStyle);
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
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${cardPos.x}px,${cardPos.y}px)`,
              pointerEvents: "none",
            }}
            className="nodrag nopan flex flex-col items-center gap-0.5"
          >
            <span
              className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] leading-none font-semibold ring-2 ring-canvas shadow-surface ${
                isRelative
                  ? "border-merise-pk/60 bg-elevated text-merise-pk underline decoration-merise-pk underline-offset-2"
                  : selected
                    ? "border-accent bg-elevated text-accent"
                    : "border-border bg-elevated text-foreground"
              }`}
            >
              {isRelative
                ? `(${data.cardinalityLabel})`
                : data.cardinalityLabel}
            </span>
            {data.role && (
              <span className="rounded bg-canvas px-1 py-px text-[9.5px] font-medium text-secondary ring-1 ring-canvas">
                {data.role}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const MeriseEdge = memo(MeriseEdgeComponent);
