import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Position,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import type { ReferentialAction } from "@/core";
import { useUiStore } from "@/store/uiStore";

export interface MldFkEdgeData extends Record<string, unknown> {
  fkColumns: string[];
  onDelete: ReferentialAction;
  isReflexive?: boolean;
  parallelOffset?: number;
  sourceTableId: string;
}

export type MldFkFlowEdge = Edge<MldFkEdgeData, "mldFkEdge">;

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

function MldFkEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  selected,
  data,
}: EdgeProps<MldFkFlowEdge>) {
  const edgeRoutingStyle = useUiStore((state) => state.edgeRoutingStyle);

  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (data?.isReflexive) {
    // Clean rounded orthogonal loop around the top-right corner of the table
    const padX = 48;
    const padY = 36;
    const r = 10;
    const rightX = Math.max(sourceX, targetX) + padX;
    const topY = Math.min(sourceY, targetY) - padY;
    edgePath = [
      `M ${sourceX} ${sourceY}`,
      `L ${rightX - r} ${sourceY}`,
      `Q ${rightX} ${sourceY} ${rightX} ${sourceY - r}`,
      `L ${rightX} ${topY + r}`,
      `Q ${rightX} ${topY} ${rightX - r} ${topY}`,
      `L ${targetX + r} ${topY}`,
      `Q ${targetX} ${topY} ${targetX} ${topY + r}`,
      `L ${targetX} ${targetY}`,
    ].join(" ");
    labelX = rightX;
    labelY = (sourceY + topY) / 2;
  } else if (edgeRoutingStyle === "straight") {
    const parallel = data?.parallelOffset ?? 0;
    const rawDx = targetX - sourceX;
    const rawDy = targetY - sourceY;
    const rawLen = Math.hypot(rawDx, rawDy) || 1;
    const shift = parallel * 18;
    const x1 = sourceX + (-rawDy / rawLen) * shift;
    const y1 = sourceY + (rawDx / rawLen) * shift;
    const x2 = targetX + (-rawDy / rawLen) * shift;
    const y2 = targetY + (rawDx / rawLen) * shift;
    edgePath = `M ${x1} ${y1} L ${x2} ${y2}`;
    labelX = (x1 + x2) / 2;
    labelY = (y1 + y2) / 2;
  } else {
    const parallel = data?.parallelOffset ?? 0;
    const shift = parallel * 16;
    const src = shiftAlongBorder(sourceX, sourceY, sourcePosition, shift);
    const tgt = shiftAlongBorder(targetX, targetY, targetPosition, shift);

    const [path, lx, ly] = getSmoothStepPath({
      sourceX: src.x,
      sourceY: src.y,
      sourcePosition,
      targetX: tgt.x,
      targetY: tgt.y,
      targetPosition,
      borderRadius: 12,
      offset: 26 + Math.abs(parallel) * 10,
    });
    edgePath = path;
    labelX = lx;
    labelY = ly;
  }

  const strokeColor = selected ? "var(--accent)" : "var(--merise-fk)";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={18}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.2 : 1.5,
          opacity: selected ? 1 : 0.85,
        }}
      />

      {data && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-medium ring-2 ring-canvas shadow-surface ${
                selected
                  ? "border-accent bg-elevated font-semibold text-accent"
                  : "border-border bg-elevated text-foreground"
              }`}
            >
              <span>{data.fkColumns.join(", ")}</span>
              {selected && (
                <span className="rounded bg-subtle px-1 text-[9px] text-muted">
                  {data.onDelete}
                </span>
              )}
            </span>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const MldFkEdge = memo(MldFkEdgeComponent);
