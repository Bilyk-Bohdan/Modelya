import type { McdModel, MldModel, Position } from "./types";

/**
 * Deterministic layered auto-layout for MLD tables:
 * - Places referenced parent tables in earlier rows and dependent / associative tables below
 * - Keeps generous spacing so FK edges and badges stay legible
 */
export function computeMldAutoLayout(
  mld: MldModel,
): Record<string, Position> {
  const tableById = new Map(mld.tables.map((t) => [t.id, t]));
  const depthCache = new Map<string, number>();
  const visiting = new Set<string>();

  function getDepth(tableId: string): number {
    if (depthCache.has(tableId)) return depthCache.get(tableId)!;
    if (visiting.has(tableId)) return 0;

    visiting.add(tableId);
    const table = tableById.get(tableId);
    let maxParentDepth = -1;
    if (table) {
      for (const fk of table.foreignKeys) {
        if (fk.targetTableId === tableId) continue;
        if (!tableById.has(fk.targetTableId)) continue;
        maxParentDepth = Math.max(maxParentDepth, getDepth(fk.targetTableId));
      }
    }
    visiting.delete(tableId);

    const depth = maxParentDepth + 1;
    depthCache.set(tableId, depth);
    return depth;
  }

  const layers = new Map<number, typeof mld.tables>();
  for (const table of mld.tables) {
    const depth = getDepth(table.id);
    const bucket = layers.get(depth) ?? [];
    bucket.push(table);
    layers.set(depth, bucket);
  }

  const sortedDepths = Array.from(layers.keys()).sort((a, b) => a - b);
  const COL_GAP = 320;
  const ROW_GAP = 270;
  const START_X = 80;
  const START_Y = 80;

  const positions: Record<string, Position> = {};
  sortedDepths.forEach((depth, rowIdx) => {
    const rowTables = layers.get(depth) ?? [];
    rowTables.forEach((table, colIdx) => {
      positions[table.sourceId] = {
        x: START_X + colIdx * COL_GAP,
        y: START_Y + rowIdx * ROW_GAP,
      };
    });
  });

  return positions;
}

/**
 * Deterministic Merise MCD auto-layout:
 * - Places inheritance parents above their children in balanced columns
 * - Places remaining entities in a clean grid
 * - Centers every association at the barycenter of its connected entities
 *   (with a small vertical offset for reflexive associations)
 */
export function computeMcdAutoLayout(mcd: McdModel): McdModel {
  const entityPositions = new Map<string, Position>();

  const childSet = new Set<string>();
  const parentToChildren = new Map<string, string[]>();
  for (const inh of mcd.inheritances) {
    parentToChildren.set(inh.parentEntityId, [...inh.childEntityIds]);
    for (const childId of inh.childEntityIds) {
      childSet.add(childId);
    }
  }

  const rootEntities = mcd.entities.filter((e) => !childSet.has(e.id));
  const COL_GAP = 320;
  const ROW_GAP = 260;
  const START_X = 80;
  const START_Y = 80;

  // Assign columns cleanly: inheritance trees occupy their own horizontal span first
  let cursorX = START_X;
  const placed = new Set<string>();

  for (const inh of mcd.inheritances) {
    if (placed.has(inh.parentEntityId)) continue;
    const validChildren = inh.childEntityIds.filter((id) =>
      mcd.entities.some((e) => e.id === id),
    );
    const span = Math.max(1, validChildren.length);
    const parentX = cursorX + ((span - 1) * COL_GAP) / 2;
    entityPositions.set(inh.parentEntityId, { x: parentX, y: START_Y });
    placed.add(inh.parentEntityId);

    validChildren.forEach((childId, idx) => {
      entityPositions.set(childId, {
        x: cursorX + idx * COL_GAP,
        y: START_Y + ROW_GAP,
      });
      placed.add(childId);
    });

    cursorX += span * COL_GAP + 60;
  }

  // Remaining root entities placed in a clean grid below or to the right
  const remaining = rootEntities.filter((e) => !placed.has(e.id));
  const baseGridY = mcd.inheritances.length > 0 ? START_Y + ROW_GAP * 2 : START_Y;
  const colsPerRow = Math.max(3, Math.ceil(Math.sqrt(remaining.length || 1)));

  remaining.forEach((entity, index) => {
    const col = index % colsPerRow;
    const row = Math.floor(index / colsPerRow);
    entityPositions.set(entity.id, {
      x: START_X + col * COL_GAP,
      y: baseGridY + row * ROW_GAP,
    });
    placed.add(entity.id);
  });

  // Fallback for any entity not yet placed (e.g. cyclic inheritance)
  mcd.entities.forEach((entity, idx) => {
    if (!entityPositions.has(entity.id)) {
      entityPositions.set(entity.id, {
        x: START_X + (idx % 3) * COL_GAP,
        y: baseGridY + ROW_GAP * 2,
      });
    }
  });

  // Position inheritances between parent and children
  const inheritances = mcd.inheritances.map((inh) => {
    const parentPos = entityPositions.get(inh.parentEntityId);
    const childPositions = inh.childEntityIds
      .map((id) => entityPositions.get(id))
      .filter((p): p is Position => p !== undefined);

    if (!parentPos || childPositions.length === 0) {
      return inh;
    }

    const avgChildX =
      childPositions.reduce((sum, p) => sum + p.x, 0) / childPositions.length;
    const minChildY = Math.min(...childPositions.map((p) => p.y));

    return {
      ...inh,
      position: {
        x: Math.round((parentPos.x + avgChildX) / 2 + 70),
        y: Math.round((parentPos.y + minChildY) / 2 + 40),
      },
    };
  });

  // Position associations at the midpoint of their connected entities
  const usedAssocSpots = new Map<string, number>();
  const associations = mcd.associations.map((assoc, idx) => {
    const linkedPositions = assoc.links
      .map((l) => entityPositions.get(l.entityId))
      .filter((p): p is Position => p !== undefined);

    if (linkedPositions.length === 0) {
      return {
        ...assoc,
        position: { x: START_X + idx * 180, y: baseGridY + ROW_GAP * 2 },
      };
    }

    const uniqueEntityIds = new Set(assoc.links.map((l) => l.entityId));
    let x: number;
    let y: number;

    if (uniqueEntityIds.size === 1) {
      // Reflexive association: offset cleanly to the right of the entity with room for cardinalities
      x = linkedPositions[0].x + 330;
      y = linkedPositions[0].y + 20;
    } else {
      x =
        linkedPositions.reduce((sum, p) => sum + p.x, 0) /
          linkedPositions.length +
        35;
      y =
        linkedPositions.reduce((sum, p) => sum + p.y, 0) /
          linkedPositions.length +
        35;
    }

    // Avoid exact overlap when two associations connect the same pair of entities
    const bucketKey = `${Math.round(x / 40)}:${Math.round(y / 40)}`;
    const count = usedAssocSpots.get(bucketKey) ?? 0;
    usedAssocSpots.set(bucketKey, count + 1);
    if (count > 0) {
      y += count * 75;
    }

    return {
      ...assoc,
      position: { x: Math.round(x), y: Math.round(y) },
    };
  });

  const entities = mcd.entities.map((entity) => ({
    ...entity,
    position: entityPositions.get(entity.id) ?? entity.position,
  }));

  return {
    ...mcd,
    entities,
    associations,
    inheritances,
  };
}
