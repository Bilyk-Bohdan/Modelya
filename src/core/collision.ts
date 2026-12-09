import type { Position } from "./types";

export interface NodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional custom minimum clearance padding for this specific obstacle */
  padding?: number;
}

export function rectsOverlap(
  a: Omit<NodeRect, "id">,
  b: Omit<NodeRect, "id">,
  defaultPadding = 20,
): boolean {
  const pad = Math.max(a.padding ?? 0, b.padding ?? defaultPadding);
  return (
    a.x < b.x + b.width + pad &&
    a.x + a.width + pad > b.x &&
    a.y < b.y + b.height + pad &&
    a.y + a.height + pad > b.y
  );
}

/**
 * Prevents a dragged node from overlapping any other node or protected label zone.
 * Resolves collisions using the minimum translation vector (so the node slides
 * cleanly along the neighbor's border) and falls back to `fallback` if wedged.
 */
export function resolveNonOverlappingPosition(
  desired: Position,
  width: number,
  height: number,
  obstacles: NodeRect[],
  fallback: Position,
  defaultPadding = 20,
): Position {
  let x = desired.x;
  let y = desired.y;

  const MAX_ITERATIONS = 10;
  for (let iter = 0; iter < MAX_ITERATIONS; iter += 1) {
    let moved = false;
    for (const obs of obstacles) {
      const pad = obs.padding ?? defaultPadding;
      if (!rectsOverlap({ x, y, width, height }, obs, pad)) {
        continue;
      }

      const pushLeft = obs.x - pad - width - x;
      const pushRight = obs.x + obs.width + pad - x;
      const pushUp = obs.y - pad - height - y;
      const pushDown = obs.y + obs.height + pad - y;

      const candidates: Array<{ dx: number; dy: number; dist: number }> = [
        { dx: pushLeft, dy: 0, dist: Math.abs(pushLeft) },
        { dx: pushRight, dy: 0, dist: Math.abs(pushRight) },
        { dx: 0, dy: pushUp, dist: Math.abs(pushUp) },
        { dx: 0, dy: pushDown, dist: Math.abs(pushDown) },
      ];
      candidates.sort((a, b) => a.dist - b.dist);

      x += candidates[0].dx;
      y += candidates[0].dy;
      moved = true;
    }

    if (!moved) {
      return { x: Math.round(x), y: Math.round(y) };
    }
  }

  const stillColliding = obstacles.some((obs) =>
    rectsOverlap({ x, y, width, height }, obs, obs.padding ?? defaultPadding),
  );
  if (stillColliding) {
    return { x: Math.round(fallback.x), y: Math.round(fallback.y) };
  }

  return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Finds the closest non-overlapping spawn position around `desired` when creating a new node.
 */
export function findFreeSpawnPosition(
  desired: Position,
  width: number,
  height: number,
  obstacles: NodeRect[],
  defaultPadding = 24,
): Position {
  if (
    !obstacles.some((obs) =>
      rectsOverlap({ ...desired, width, height }, obs, obs.padding ?? defaultPadding),
    )
  ) {
    return { x: Math.round(desired.x), y: Math.round(desired.y) };
  }

  const STEP = 48;
  for (let ring = 1; ring <= 14; ring += 1) {
    for (let dx = -ring; dx <= ring; dx += 1) {
      for (let dy = -ring; dy <= ring; dy += 1) {
        if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
        const candidate: Position = {
          x: desired.x + dx * STEP,
          y: desired.y + dy * STEP,
        };
        if (
          !obstacles.some((obs) =>
            rectsOverlap(
              { ...candidate, width, height },
              obs,
              obs.padding ?? defaultPadding,
            ),
          )
        ) {
          return { x: Math.round(candidate.x), y: Math.round(candidate.y) };
        }
      }
    }
  }

  return { x: Math.round(desired.x), y: Math.round(desired.y) };
}
