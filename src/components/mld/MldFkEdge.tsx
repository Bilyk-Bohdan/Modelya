import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import type { ReferentialAction } from "@/core";

export interface MldFkEdgeData extends Record<string, unknown> {
  fkColumns: string[];
  onDelete: ReferentialAction;
  isReflexive?: boolean;
  parallelOffset?: number;
  sourceTableId: string;
}

export type MldFkFlowEdge = Edge<MldFkEdgeData, "mldFkEdge">;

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
  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (data?.isReflexive) {
    // Draw a clean self-loop arc on the right/top of the table
    const loopW = 70;
    const loopH = 55;
    edgePath = `M ${sourceX} ${sourceY} C ${sourceX + loopW} ${sourceY - loopH}, ${targetX + loopW} ${targetY + loopH}, ${targetX} ${targetY}`;
    labelX = Math.max(sourceX, targetX) + loopW * 0.72;
    labelY = (sourceY + targetY) / 2;
  } else if (data?.parallelOffset && data.parallelOffset !== 0) {
    const midX = (sourceX + targetX) / 2;
    const midY = (sourceY + targetY) / 2;
    const dx = targetX - sourceX;
    const dy = targetY - sourceY;
    const len = Math.hypot(dx, dy) || 1;
    const offset = data.parallelOffset * 40;
    const ctrlX = midX - (dy / len) * offset;
    const ctrlY = midY + (dx / len) * offset;
    edgePath = `M ${sourceX} ${sourceY} Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`;
    labelX = 0.25 * sourceX + 0.5 * ctrlX + 0.25 * targetX;
    labelY = 0.25 * sourceY + 0.5 * ctrlY + 0.25 * targetY;
  } else {
    const [path, lx, ly] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      curvature: 0.25,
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
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] shadow-surface ${
                selected
                  ? "border-accent bg-elevated font-semibold text-accent"
                  : "border-border bg-elevated/95 text-secondary"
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
