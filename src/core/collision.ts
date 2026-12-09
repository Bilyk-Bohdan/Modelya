import type { Position } from "./types";

export interface NodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional uniform minimum clearance padding for this obstacle */
  padding?: number;
  /** Optional horizontal minimum clearance padding (overrides `padding` on X axis) */
  paddingX?: number;
  /** Optional vertical minimum clearance padding (overrides `padding` on Y axis) */
  paddingY?: number;
}

function getObstaclePadding(
  obs: Omit<NodeRect, "id">,
  defaultPadding: number,
): { padX: number; padY: number } {
  const base = obs.padding ?? defaultPadding;
  return {
    padX: obs.paddingX ?? base,
    padY: obs.paddingY ?? base,
  };
}

export function rectsOverlap(
  a: Omit<NodeRect, "id">,
  b: Omit<NodeRect, "id">,
  defaultPadding = 20,
): boolean {
  const pa = getObstaclePadding(a, 0);
  const pb = getObstaclePadding(b, defaultPadding);
  const padX = Math.max(pa.padX, pb.padX);
  const padY = Math.max(pa.padY, pb.padY);

  return (
    a.x < b.x + b.width + padX &&
    a.x + a.width + padX > b.x &&
    a.y < b.y + b.height + padY &&
    a.y + a.height + padY > b.y
  );
}

/**
 * Prevents a dragged node from overlapping any other node or protected label zone.
 * Supports directional paddingX/paddingY (e.g. extra horizontal clearance between
 * two entities connected by a direct-binary verb so cardinalities never hit the verb).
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
      if (!rectsOverlap({ x, y, width, height }, obs, defaultPadding)) {
        continue;
      }

      const { padX, padY } = getObstaclePadding(obs, defaultPadding);
      const pushLeft = obs.x - padX - width - x;
      const pushRight = obs.x + obs.width + padX - x;
      const pushUp = obs.y - padY - height - y;
      const pushDown = obs.y + obs.height + padY - y;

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
    rectsOverlap({ x, y, width, height }, obs, defaultPadding),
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
      rectsOverlap({ ...desired, width, height }, obs, defaultPadding),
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
            rectsOverlap({ ...candidate, width, height }, obs, defaultPadding),
          )
        ) {
          return { x: Math.round(candidate.x), y: Math.round(candidate.y) };
        }
      }
    }
  }

  return { x: Math.round(desired.x), y: Math.round(desired.y) };
}
