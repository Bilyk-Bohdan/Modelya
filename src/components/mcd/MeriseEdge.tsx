import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";

export interface MeriseEdgeData extends Record<string, unknown> {
  kind: "association-link" | "inheritance-parent" | "inheritance-child";
  cardinalityLabel?: string;
  role?: string;
  isRelativeIdentifier?: boolean;
  /** Offset curvature for parallel/reflexive edges between the same pair of nodes */
  curvatureOffset?: number;
  ownerKind: "association" | "inheritance";
  ownerId: string;
}

export type MeriseFlowEdge = Edge<MeriseEdgeData, "meriseEdge">;

function MeriseEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps<MeriseFlowEdge>) {
  const curvature =
    data?.curvatureOffset !== undefined ? 0.25 + data.curvatureOffset : 0.25;

  // For reflexive / parallel links, slightly curve via midpoint offset
  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (data?.curvatureOffset && data.curvatureOffset !== 0) {
    const midX = (sourceX + targetX) / 2;
    const midY = (sourceY + targetY) / 2;
    const dx = targetX - sourceX;
    const dy = targetY - sourceY;
    const len = Math.hypot(dx, dy) || 1;
    const offset = data.curvatureOffset * 46;
    const ctrlX = midX - (dy / len) * offset;
    const ctrlY = midY + (dx / len) * offset;
    edgePath = `M ${sourceX} ${sourceY} Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`;
    // Place cardinality closer to entity (t = 0.28 along quadratic curve from source=entity)
    const t = 0.32;
    labelX =
      (1 - t) * (1 - t) * sourceX +
      2 * (1 - t) * t * ctrlX +
      t * t * targetX;
    labelY =
      (1 - t) * (1 - t) * sourceY +
      2 * (1 - t) * t * ctrlY +
      t * t * targetY;
  } else {
    const [path] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      curvature,
    });
    edgePath = path;
    // Place cardinality badge closer to the entity (source = entity, target = association)
    labelX = sourceX + (targetX - sourceX) * 0.36;
    labelY = sourceY + (targetY - sourceY) * 0.36;
  }

  const isInheritance =
    data?.kind === "inheritance-parent" || data?.kind === "inheritance-child";

  const strokeColor = selected
    ? "var(--accent)"
    : isInheritance
      ? "var(--merise-inheritance)"
      : data?.isRelativeIdentifier
        ? "var(--merise-pk)"
        : "var(--text-muted)";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.2 : isInheritance ? 1.8 : 1.5,
          strokeDasharray:
            data?.kind === "inheritance-child" ? "5 4" : undefined,
        }}
      />

      {data?.kind === "association-link" && data.cardinalityLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan flex flex-col items-center gap-0.5"
          >
            <span
              className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow-surface transition-colors ${
                data.isRelativeIdentifier
                  ? "border-merise-pk/50 bg-elevated text-merise-pk underline decoration-merise-pk underline-offset-2"
                  : selected
                    ? "border-accent bg-elevated text-accent"
                    : "border-border bg-elevated text-foreground"
              }`}
            >
              {data.isRelativeIdentifier
                ? `(${data.cardinalityLabel})`
                : data.cardinalityLabel}
            </span>
            {data.role && (
              <span className="rounded bg-canvas/90 px-1 text-[9px] font-medium text-secondary">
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
