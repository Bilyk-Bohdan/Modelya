import type { Position } from "./types";

export type HandleSide = "top" | "right" | "bottom" | "left";

export interface EdgeAnchorInput {
  id: string;
  sourceId: string;
  sourceSide: HandleSide;
  sourceCenter: Position;
  sourceSize: { width: number; height: number };
  targetId: string;
  targetSide: HandleSide;
  targetCenter: Position;
  targetSize: { width: number; height: number };
}

export interface EdgeAnchorOffsets {
  sourceBorderOffset: number;
  targetBorderOffset: number;
}

/**
 * Distributes multiple edges attached to the same side of a node evenly along that border,
 * ordered by the opposite node's perpendicular coordinate to avoid line crossings.
 */
export function computeDistributedBorderOffsets(
  inputs: EdgeAnchorInput[],
): Map<string, EdgeAnchorOffsets> {
  const result = new Map<string, EdgeAnchorOffsets>();
  for (const item of inputs) {
    result.set(item.id, { sourceBorderOffset: 0, targetBorderOffset: 0 });
  }

  type GroupEntry = {
    edgeId: string;
    isSource: boolean;
    side: HandleSide;
    sideLength: number;
    sortCoord: number;
  };

  const groups = new Map<string, GroupEntry[]>();

  const pushToGroup = (nodeId: string, entry: GroupEntry) => {
    const key = `${nodeId}::${entry.side}`;
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  };

  for (const item of inputs) {
    const srcHorizontal =
      item.sourceSide === "top" || item.sourceSide === "bottom";
    pushToGroup(item.sourceId, {
      edgeId: item.id,
      isSource: true,
      side: item.sourceSide,
      sideLength: srcHorizontal
        ? item.sourceSize.width
        : item.sourceSize.height,
      sortCoord: srcHorizontal ? item.targetCenter.x : item.targetCenter.y,
    });

    const tgtHorizontal =
      item.targetSide === "top" || item.targetSide === "bottom";
    pushToGroup(item.targetId, {
      edgeId: item.id,
      isSource: false,
      side: item.targetSide,
      sideLength: tgtHorizontal
        ? item.targetSize.width
        : item.targetSize.height,
      sortCoord: tgtHorizontal ? item.sourceCenter.x : item.sourceCenter.y,
    });
  }

  for (const entries of groups.values()) {
    if (entries.length <= 1) continue;

    // Sort by opposite node's perpendicular coordinate (tie-break deterministically by edgeId)
    entries.sort((a, b) =>
      a.sortCoord !== b.sortCoord
        ? a.sortCoord - b.sortCoord
        : a.edgeId.localeCompare(b.edgeId),
    );

    const sideLen = entries[0].sideLength;
    // Keep anchor points safely away from rounded corners
    const cornerMargin = Math.min(28, sideLen * 0.22);
    const usableSpan = Math.max(20, sideLen - cornerMargin * 2);
    const maxStep = entries[0].side === "top" || entries[0].side === "bottom" ? 56 : 42;
    const step = Math.min(maxStep, usableSpan / entries.length);
    const count = entries.length;

    entries.forEach((entry, idx) => {
      const offset = Math.round((idx - (count - 1) / 2) * step);
      const current = result.get(entry.edgeId)!;
      if (entry.isSource) {
        current.sourceBorderOffset = offset;
      } else {
        current.targetBorderOffset = offset;
      }
    });
  }

  return result;
}
