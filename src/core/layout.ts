import type { McdAssociation, McdEntity, McdModel, MldModel, Position } from "./types";

/**
 * Computes the centered auto-follow position for an association based on its linked entities.
 * Uses approximate visual centers so the capsule aligns cleanly between entities.
 */
export function computeAssociationAutoPosition(
  assoc: McdAssociation,
  entities: McdEntity[],
): Position {
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const linked = assoc.links
    .map((l) => entityMap.get(l.entityId))
    .filter((e): e is McdEntity => e !== undefined);

  if (linked.length === 0) {
    return assoc.position;
  }

  const ENTITY_W = 236;
  const ENTITY_H = 140;
  const ASSOC_W = assoc.attributes.length > 0 ? 170 : Math.max(106, assoc.name.length * 7.5 + 34);
  const ASSOC_H = assoc.attributes.length > 0 ? 32 + assoc.attributes.length * 22 : 30;

  const uniqueIds = new Set(linked.map((e) => e.id));
  if (uniqueIds.size === 1) {
    // Reflexive association: sits cleanly to the right of its entity
    const ent = linked[0];
    return {
      x: Math.round(ent.position.x + ENTITY_W + 96),
      y: Math.round(ent.position.y + (ENTITY_H - ASSOC_H) / 2),
    };
  }

  const avgCenterX =
    linked.reduce((sum, e) => sum + e.position.x + ENTITY_W / 2, 0) /
    linked.length;
  const avgCenterY =
    linked.reduce((sum, e) => sum + e.position.y + ENTITY_H / 2, 0) /
    linked.length;

  return {
    x: Math.round(avgCenterX - ASSOC_W / 2),
    y: Math.round(avgCenterY - ASSOC_H / 2),
  };
}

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
  const COL_GAP = 470;
  const ROW_GAP = 310;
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

  // Position associations at the midpoint of their connected entities and reset manual pin
  const usedAssocSpots = new Map<string, number>();
  const entities = mcd.entities.map((entity) => ({
    ...entity,
    position: entityPositions.get(entity.id) ?? entity.position,
  }));

  const associations = mcd.associations.map((assoc, idx) => {
    const linkedPositions = assoc.links
      .map((l) => entityPositions.get(l.entityId))
      .filter((p): p is Position => p !== undefined);

    if (linkedPositions.length === 0) {
      return {
        ...assoc,
        manualPosition: false,
        position: { x: START_X + idx * 180, y: baseGridY + ROW_GAP * 2 },
      };
    }

    const basePos = computeAssociationAutoPosition(assoc, entities);
    const x = basePos.x;
    let y = basePos.y;

    // Avoid exact overlap when two associations connect the same pair of entities
    const bucketKey = `${Math.round(x / 40)}:${Math.round(y / 40)}`;
    const count = usedAssocSpots.get(bucketKey) ?? 0;
    usedAssocSpots.set(bucketKey, count + 1);
    if (count > 0) {
      y += count * 75;
    }

    return {
      ...assoc,
      manualPosition: false,
      position: { x: Math.round(x), y: Math.round(y) },
    };
  });

  const assocPositionMap = new Map(
    associations.map((a) => [a.id, a.position]),
  );

  const constraints = (mcd.constraints ?? []).map((cst, idx) => {
    const linked = cst.associationIds
      .map((id) => assocPositionMap.get(id))
      .filter((p): p is Position => p !== undefined);
    if (linked.length === 0) {
      return {
        ...cst,
        position: { x: START_X + idx * 110, y: baseGridY + ROW_GAP * 2 + 80 },
      };
    }
    const avgX = linked.reduce((sum, p) => sum + p.x, 0) / linked.length;
    const avgY = linked.reduce((sum, p) => sum + p.y, 0) / linked.length;
    return {
      ...cst,
      position: { x: Math.round(avgX + 24), y: Math.round(avgY + 62) },
    };
  });

  return {
    ...mcd,
    entities,
    associations,
    inheritances,
    constraints,
  };
}
