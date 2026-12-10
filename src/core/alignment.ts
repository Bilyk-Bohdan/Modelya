import type { Position } from "./types";

export interface AlignmentCandidate {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Connected neighbors get a wider snap radius and take precedence */
  connected?: boolean;
}

export interface AlignmentGuide {
  orientation: "horizontal" | "vertical";
  /** X coordinate for vertical guide, Y coordinate for horizontal guide */
  position: number;
  from: number;
  to: number;
}

/**
 * Snaps a dragged node's center horizontally and/or vertically to nearby neighbor centers
 * so connecting edges become perfectly straight lines (triggered while holding Cmd / Ctrl).
 */
export function computeMagneticAlignment(params: {
  draggedId: string;
  desired: Position;
  width: number;
  height: number;
  candidates: AlignmentCandidate[];
  connectedThreshold?: number;
  otherThreshold?: number;
}): { position: Position; guides: AlignmentGuide[] } {
  const {
    draggedId,
    desired,
    width,
    height,
    candidates,
    connectedThreshold = 72,
    otherThreshold = 28,
  } = params;

  const desiredCx = desired.x + width / 2;
  const desiredCy = desired.y + height / 2;

  let bestX: {
    targetCx: number;
    dist: number;
    connected: boolean;
    candidate: AlignmentCandidate;
  } | null = null;

  let bestY: {
    targetCy: number;
    dist: number;
    connected: boolean;
    candidate: AlignmentCandidate;
  } | null = null;

  for (const cand of candidates) {
    if (cand.id === draggedId) continue;
    const isConnected = Boolean(cand.connected);
    const limit = isConnected ? connectedThreshold : otherThreshold;

    const candCx = cand.x + cand.width / 2;
    const candCy = cand.y + cand.height / 2;

    const dx = Math.abs(desiredCx - candCx);
    if (dx <= limit) {
      const better =
        !bestX ||
        (isConnected && !bestX.connected) ||
        (isConnected === bestX.connected && dx < bestX.dist);
      if (better) {
        bestX = { targetCx: candCx, dist: dx, connected: isConnected, candidate: cand };
      }
    }

    const dy = Math.abs(desiredCy - candCy);
    if (dy <= limit) {
      const better =
        !bestY ||
        (isConnected && !bestY.connected) ||
        (isConnected === bestY.connected && dy < bestY.dist);
      if (better) {
        bestY = { targetCy: candCy, dist: dy, connected: isConnected, candidate: cand };
      }
    }
  }

  const snappedX = bestX ? Math.round(bestX.targetCx - width / 2) : desired.x;
  const snappedY = bestY ? Math.round(bestY.targetCy - height / 2) : desired.y;

  const guides: AlignmentGuide[] = [];
  if (bestX) {
    const c = bestX.candidate;
    guides.push({
      orientation: "vertical",
      position: Math.round(bestX.targetCx),
      from: Math.min(snappedY, c.y) - 24,
      to: Math.max(snappedY + height, c.y + c.height) + 24,
    });
  }
  if (bestY) {
    const c = bestY.candidate;
    guides.push({
      orientation: "horizontal",
      position: Math.round(bestY.targetCy),
      from: Math.min(snappedX, c.x) - 24,
      to: Math.max(snappedX + width, c.x + c.width) + 24,
    });
  }

  return {
    position: { x: snappedX, y: snappedY },
    guides,
  };
}
