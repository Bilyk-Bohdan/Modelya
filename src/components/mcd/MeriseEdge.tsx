import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Position,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";

export interface MeriseEdgeData extends Record<string, unknown> {
  kind:
    | "direct-binary"
    | "association-link"
    | "inheritance-parent"
    | "inheritance-child";
  /** For association-link */
  cardinalityLabel?: string;
  role?: string;
  isRelativeIdentifier?: boolean;
  /** For direct-binary (verb centered on the path + both cardinalities) */
  verbLabel?: string;
  sourceCardinalityLabel?: string;
  sourceRole?: string;
  sourceIsRelative?: boolean;
  targetCardinalityLabel?: string;
  targetRole?: string;
  targetIsRelative?: boolean;
  errorCount?: number;
  warningCount?: number;
  /** Offset for parallel/reflexive edges connecting the same pair of nodes */
  parallelOffset?: number;
  ownerKind: "association" | "inheritance";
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

interface CardinalityPillProps {
  label: string;
  role?: string;
  isRelative?: boolean;
  selected?: boolean;
  x: number;
  y: number;
}

function CardinalityPill({
  label,
  role,
  isRelative,
  selected,
  x,
  y,
}: CardinalityPillProps) {
  return (
    <div
      style={{
        position: "absolute",
        transform: `translate(-50%, -50%) translate(${x}px,${y}px)`,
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
        {isRelative ? `(${label})` : label}
      </span>
      {role && (
        <span className="rounded bg-canvas px-1 py-px text-[9.5px] font-medium text-secondary ring-1 ring-canvas">
          {role}
        </span>
      )}
    </div>
  );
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
  data,
}: EdgeProps<MeriseFlowEdge>) {
  const edgeRoutingStyle = useUiStore((state) => state.edgeRoutingStyle);
  const parallel = data?.parallelOffset ?? 0;

  let edgePath: string;
  let labelX: number;
  let labelY: number;
  let srcCardPos: { x: number; y: number };
  let tgtCardPos: { x: number; y: number };

  if (edgeRoutingStyle === "straight") {
    const rawDx = targetX - sourceX;
    const rawDy = targetY - sourceY;
    const rawLen = Math.hypot(rawDx, rawDy) || 1;
    const shift = parallel * 18;
    const nx = -rawDy / rawLen;
    const ny = rawDx / rawLen;

    const x1 = sourceX + nx * shift;
    const y1 = sourceY + ny * shift;
    const x2 = targetX + nx * shift;
    const y2 = targetY + ny * shift;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    edgePath = `M ${x1} ${y1} L ${x2} ${y2}`;
    labelX = (x1 + x2) / 2;
    labelY = (y1 + y2) / 2;

    const cardDist = Math.min(28, len * 0.24);
    srcCardPos = { x: x1 + ux * cardDist, y: y1 + uy * cardDist };
    tgtCardPos = { x: x2 - ux * cardDist, y: y2 - uy * cardDist };
  } else {
    const borderShift = parallel * 16;
    const src = shiftAlongBorder(sourceX, sourceY, sourcePosition, borderShift);
    const tgt = shiftAlongBorder(targetX, targetY, targetPosition, borderShift);
    const stepOffset = 28 + Math.abs(parallel) * 10;

    const [path, lx, ly] = getSmoothStepPath({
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
    labelX = lx;
    labelY = ly;
    srcCardPos = anchorAlongHandle(src.x, src.y, sourcePosition, 24);
    tgtCardPos = anchorAlongHandle(tgt.x, tgt.y, targetPosition, 24);
  }

  const isInheritance =
    data?.kind === "inheritance-parent" || data?.kind === "inheritance-child";
  const hasRelative =
    Boolean(data?.isRelativeIdentifier) ||
    Boolean(data?.sourceIsRelative) ||
    Boolean(data?.targetIsRelative);

  const strokeColor = selected
    ? "var(--accent)"
    : isInheritance
      ? "var(--merise-inheritance)"
      : hasRelative
        ? "var(--merise-pk)"
        : "var(--text-muted)";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        interactionWidth={18}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2 : isInheritance ? 1.6 : 1.4,
          strokeDasharray:
            data?.kind === "inheritance-child" ? "5 4" : undefined,
        }}
      />

      {data?.kind === "direct-binary" && (
        <EdgeLabelRenderer>
          {/* Cardinalité côté source ancrée sur le segment sortant */}
          {data.sourceCardinalityLabel && (
            <CardinalityPill
              label={data.sourceCardinalityLabel}
              role={data.sourceRole}
              isRelative={data.sourceIsRelative}
              selected={selected}
              x={srcCardPos.x}
              y={srcCardPos.y}
            />
          )}

          {/* Verbe centré exactement sur le tracé orthogonal */}
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan"
          >
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                useProjectStore
                  .getState()
                  .setSelection({ kind: "association", id: data.ownerId });
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ring-4 ring-canvas transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                selected
                  ? "border-merise-association bg-elevated text-foreground shadow-surface"
                  : "border-border bg-elevated text-foreground shadow-surface hover:border-merise-association/70"
              }`}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: "var(--merise-association)" }}
              />
              <span>{data.verbLabel || "Association"}</span>
              {(data.errorCount ?? 0) > 0 && (
                <AlertCircle className="h-3 w-3 text-merise-error" />
              )}
              {(data.errorCount ?? 0) === 0 && (data.warningCount ?? 0) > 0 && (
                <AlertTriangle className="h-3 w-3 text-merise-warning" />
              )}
            </button>
          </div>

          {/* Cardinalité côté cible ancrée sur le segment entrant */}
          {data.targetCardinalityLabel && (
            <CardinalityPill
              label={data.targetCardinalityLabel}
              role={data.targetRole}
              isRelative={data.targetIsRelative}
              selected={selected}
              x={tgtCardPos.x}
              y={tgtCardPos.y}
            />
          )}
        </EdgeLabelRenderer>
      )}

      {data?.kind === "association-link" && data.cardinalityLabel && (
        <EdgeLabelRenderer>
          <CardinalityPill
            label={data.cardinalityLabel}
            role={data.role}
            isRelative={data.isRelativeIdentifier}
            selected={selected}
            x={srcCardPos.x}
            y={srcCardPos.y}
          />
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const MeriseEdge = memo(MeriseEdgeComponent);
