import { findFreeSpawnPosition, type NodeRect } from "./collision";
import { isCardinalityMany } from "./identifiers";
import type {
  McdAssociation,
  McdEntity,
  McdGroup,
  McdModel,
  MldModel,
  MldTable,
  Position,
} from "./types";

function estimateEntitySize(entity: McdEntity): { width: number; height: number } {
  const rows = Math.max(1, entity.attributes.length);
  return {
    width: 244,
    height: 48 + rows * 28,
  };
}

function estimateAssocSize(assoc: McdAssociation): { width: number; height: number } {
  return {
    width:
      assoc.attributes.length > 0
        ? 180
        : Math.max(110, Math.round(assoc.name.length * 7.5 + 38)),
    height:
      assoc.attributes.length > 0
        ? 36 + assoc.attributes.length * 24
        : 32,
  };
}

function estimateMldTableSize(table: MldTable): { width: number; height: number } {
  const rows = Math.max(1, table.columns.length);
  return {
    width: 268,
    height: 48 + rows * 27,
  };
}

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

  const assocSize = estimateAssocSize(assoc);

  const uniqueIds = new Set(linked.map((e) => e.id));
  if (uniqueIds.size === 1) {
    const ent = linked[0];
    const entSize = estimateEntitySize(ent);
    return {
      x: Math.round(ent.position.x + entSize.width + 96),
      y: Math.round(ent.position.y + (entSize.height - assocSize.height) / 2),
    };
  }

  const avgCenterX =
    linked.reduce((sum, e) => sum + e.position.x + estimateEntitySize(e).width / 2, 0) /
    linked.length;
  const avgCenterY =
    linked.reduce((sum, e) => sum + e.position.y + estimateEntitySize(e).height / 2, 0) /
    linked.length;

  return {
    x: Math.round(avgCenterX - assocSize.width / 2),
    y: Math.round(avgCenterY - assocSize.height / 2),
  };
}

/**
 * Graph-aware layered auto-layout for MLD tables:
 * - Places referenced parent tables in earlier rows and dependent / associative tables below
 * - Applies barycenter ordering within each row to minimize FK edge crossings
 * - Dynamically adapts vertical spacing to actual table heights so tall tables never overlap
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

  // Build neighbor map for barycenter crossing minimization
  const neighbors = new Map<string, Set<string>>();
  for (const t of mld.tables) {
    neighbors.set(t.id, new Set());
  }
  for (const t of mld.tables) {
    for (const fk of t.foreignKeys) {
      if (fk.targetTableId === t.id || !tableById.has(fk.targetTableId)) continue;
      neighbors.get(t.id)?.add(fk.targetTableId);
      neighbors.get(fk.targetTableId)?.add(t.id);
    }
  }

  const layersMap = new Map<number, MldTable[]>();
  for (const table of mld.tables) {
    const depth = getDepth(table.id);
    const bucket = layersMap.get(depth) ?? [];
    bucket.push(table);
    layersMap.set(depth, bucket);
  }

  const sortedDepths = Array.from(layersMap.keys()).sort((a, b) => a - b);
  const rows = sortedDepths.map((d) => layersMap.get(d) ?? []);

  // Barycenter sweeps to reduce edge crossings
  const colIndexOf = new Map<string, number>();
  const rebuildIndex = () => {
    colIndexOf.clear();
    for (const row of rows) {
      row.forEach((t, idx) => colIndexOf.set(t.id, idx));
    }
  };
  rebuildIndex();

  for (let pass = 0; pass < 2; pass += 1) {
    for (let r = 1; r < rows.length; r += 1) {
      const prevIds = new Set(rows[r - 1].map((t) => t.id));
      rows[r].sort((a, b) => {
        const bary = (t: MldTable) => {
          const linked = Array.from(neighbors.get(t.id) ?? []).filter((id) =>
            prevIds.has(id),
          );
          if (linked.length === 0) return colIndexOf.get(t.id) ?? 0;
          return (
            linked.reduce((s, id) => s + (colIndexOf.get(id) ?? 0), 0) /
            linked.length
          );
        };
        return bary(a) - bary(b);
      });
      rebuildIndex();
    }
    for (let r = rows.length - 2; r >= 0; r -= 1) {
      const nextIds = new Set(rows[r + 1].map((t) => t.id));
      rows[r].sort((a, b) => {
        const bary = (t: MldTable) => {
          const linked = Array.from(neighbors.get(t.id) ?? []).filter((id) =>
            nextIds.has(id),
          );
          if (linked.length === 0) return colIndexOf.get(t.id) ?? 0;
          return (
            linked.reduce((s, id) => s + (colIndexOf.get(id) ?? 0), 0) /
            linked.length
          );
        };
        return bary(a) - bary(b);
      });
      rebuildIndex();
    }
  }

  const COL_GAP = 350;
  const ROW_MARGIN = 120;
  const START_X = 80;
  let cursorY = 80;

  const positions: Record<string, Position> = {};
  for (const rowTables of rows) {
    let maxRowHeight = 140;
    rowTables.forEach((table, colIdx) => {
      const size = estimateMldTableSize(table);
      maxRowHeight = Math.max(maxRowHeight, size.height);
      positions[table.sourceId] = {
        x: START_X + colIdx * COL_GAP,
        y: Math.round(cursorY),
      };
    });
    cursorY += maxRowHeight + ROW_MARGIN;
  }

  return positions;
}

/**
 * Graph-aware Merise MCD auto-layout:
 * - Groups connected components and keeps visual-group members adjacent
 * - Respects inheritance hierarchies (parents strictly above children) and 1-N dependency flow
 * - Minimizes edge crossings using barycenter row sorting
 * - Dynamically sizes vertical gaps from actual entity heights (no overlap on tall entities)
 * - Places associations & constraints collision-free relative to all entities
 * - Auto-refits visual groups (`mcd.groups`) around their member entities
 */
export function computeMcdAutoLayout(mcd: McdModel): McdModel {
  if (mcd.entities.length === 0) {
    return mcd;
  }

  const entityById = new Map(mcd.entities.map((e) => [e.id, e]));
  const entitySizes = new Map(
    mcd.entities.map((e) => [e.id, estimateEntitySize(e)]),
  );

  // 1. Capture group membership BEFORE moving entities (explicit groupId or visual enclosure)
  const groupMembers = new Map<string, Set<string>>();
  const entityGroupMap = new Map<string, string>();
  for (const grp of mcd.groups) {
    groupMembers.set(grp.id, new Set());
  }
  for (const ent of mcd.entities) {
    const size = entitySizes.get(ent.id)!;
    let matchedGroupId: string | undefined =
      ent.groupId && groupMembers.has(ent.groupId) ? ent.groupId : undefined;

    if (!matchedGroupId) {
      const cx = ent.position.x + size.width / 2;
      const cy = ent.position.y + size.height / 2;
      for (const grp of mcd.groups) {
        if (
          cx >= grp.position.x &&
          cx <= grp.position.x + grp.width &&
          cy >= grp.position.y &&
          cy <= grp.position.y + grp.height
        ) {
          matchedGroupId = grp.id;
          break;
        }
      }
    }

    if (matchedGroupId) {
      groupMembers.get(matchedGroupId)?.add(ent.id);
      entityGroupMap.set(ent.id, matchedGroupId);
    }
  }

  // 2. Build undirected adjacency + directed hierarchy edges (inheritance + 1-N parent -> child)
  const adj = new Map<string, Set<string>>();
  const inhParentsOf = new Map<string, Set<string>>();
  const inhChildrenOf = new Map<string, Set<string>>();
  const directedOut = new Map<string, Set<string>>();
  const directedIn = new Map<string, Set<string>>();

  for (const e of mcd.entities) {
    adj.set(e.id, new Set());
    inhParentsOf.set(e.id, new Set());
    inhChildrenOf.set(e.id, new Set());
    directedOut.set(e.id, new Set());
    directedIn.set(e.id, new Set());
  }

  const addUndirected = (a: string, b: string) => {
    if (a === b || !entityById.has(a) || !entityById.has(b)) return;
    adj.get(a)?.add(b);
    adj.get(b)?.add(a);
  };

  for (const inh of mcd.inheritances) {
    if (!entityById.has(inh.parentEntityId)) continue;
    for (const childId of inh.childEntityIds) {
      if (!entityById.has(childId) || childId === inh.parentEntityId) continue;
      addUndirected(inh.parentEntityId, childId);
      inhParentsOf.get(childId)?.add(inh.parentEntityId);
      inhChildrenOf.get(inh.parentEntityId)?.add(childId);
      directedOut.get(inh.parentEntityId)?.add(childId);
      directedIn.get(childId)?.add(inh.parentEntityId);
    }
  }

  for (const assoc of mcd.associations) {
    const validLinks = assoc.links.filter((l) => entityById.has(l.entityId));
    for (let i = 0; i < validLinks.length; i += 1) {
      for (let j = i + 1; j < validLinks.length; j += 1) {
        addUndirected(validLinks[i].entityId, validLinks[j].entityId);
      }
    }

    // Functional binary 1-N direction: "n" parent -> "1" dependent child
    if (validLinks.length === 2) {
      const [a, b] = validLinks;
      if (a.entityId !== b.entityId) {
        const aMany = isCardinalityMany(a.cardinality.max);
        const bMany = isCardinalityMany(b.cardinality.max);
        if (aMany && !bMany) {
          directedOut.get(a.entityId)?.add(b.entityId);
          directedIn.get(b.entityId)?.add(a.entityId);
        } else if (bMany && !aMany) {
          directedOut.get(b.entityId)?.add(a.entityId);
          directedIn.get(a.entityId)?.add(b.entityId);
        }
      }
    }
  }

  // Keep entities of the same visual group connected softly so they stay together
  for (const members of groupMembers.values()) {
    const arr = Array.from(members);
    for (let i = 1; i < arr.length; i += 1) {
      addUndirected(arr[0], arr[i]);
    }
  }

  // 3. Find connected components (largest first, deterministic order)
  const visited = new Set<string>();
  const components: string[][] = [];
  for (const e of mcd.entities) {
    if (visited.has(e.id)) continue;
    const comp: string[] = [];
    const queue = [e.id];
    visited.add(e.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const next of adj.get(cur) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    components.push(comp);
  }
  components.sort((a, b) => b.length - a.length);

  // 4. Layout each connected component into balanced rows with barycenter ordering
  const COL_GAP = 470;
  const ROW_MARGIN = 155;
  const COMP_GAP_Y = 180;
  const START_X = 80;
  let globalCursorY = 80;

  const entityPositions = new Map<string, Position>();

  for (const comp of components) {
    const compSet = new Set(comp);
    const layerOf = new Map<string, number>();

    // Seed roots: inheritance parents (not children) or nodes with zero incoming directed edges
    const seeds = comp.filter(
      (id) =>
        (inhParentsOf.get(id)?.size ?? 0) === 0 &&
        ((inhChildrenOf.get(id)?.size ?? 0) > 0 ||
          (directedIn.get(id)?.size ?? 0) === 0),
    );
    if (seeds.length === 0) {
      // Fallback: pick highest-degree node in component
      const best = [...comp].sort(
        (a, b) => (adj.get(b)?.size ?? 0) - (adj.get(a)?.size ?? 0),
      )[0];
      seeds.push(best);
    }

    // BFS layering from seeds
    const bfsQueue: string[] = [];
    for (const s of seeds) {
      layerOf.set(s, 0);
      bfsQueue.push(s);
    }
    while (bfsQueue.length > 0) {
      const cur = bfsQueue.shift()!;
      const curLayer = layerOf.get(cur) ?? 0;

      // Prioritize inheritance children & directed outgoing neighbors first
      const orderedNeighbors = Array.from(adj.get(cur) ?? [])
        .filter((n) => compSet.has(n))
        .sort((a, b) => {
          const aChild = inhChildrenOf.get(cur)?.has(a) ? 0 : 1;
          const bChild = inhChildrenOf.get(cur)?.has(b) ? 0 : 1;
          return aChild - bChild;
        });

      for (const next of orderedNeighbors) {
        if (!layerOf.has(next)) {
          layerOf.set(next, curLayer + 1);
          bfsQueue.push(next);
        }
      }
    }

    // Enforce strict inheritance hierarchy: every child MUST sit strictly below its parent
    for (let iter = 0; iter < comp.length; iter += 1) {
      let changed = false;
      for (const id of comp) {
        for (const parentId of inhParentsOf.get(id) ?? []) {
          const pLayer = layerOf.get(parentId) ?? 0;
          const cLayer = layerOf.get(id) ?? 0;
          if (cLayer <= pLayer) {
            layerOf.set(id, pLayer + 1);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }

    // Group into rows and fold overly wide single rows (> maxCols) for clean readability
    const maxCols = Math.max(3, Math.min(4, Math.ceil(Math.sqrt(comp.length * 1.35))));
    const rawLayers = new Map<number, string[]>();
    for (const id of comp) {
      const l = layerOf.get(id) ?? 0;
      const list = rawLayers.get(l) ?? [];
      list.push(id);
      rawLayers.set(l, list);
    }

    const sortedLayerKeys = Array.from(rawLayers.keys()).sort((a, b) => a - b);
    const rows: string[][] = [];
    for (const key of sortedLayerKeys) {
      const row = rawLayers.get(key) ?? [];
      // Sort initial row by visual group so group members stay contiguous
      row.sort((a, b) => {
        const ga = entityGroupMap.get(a) ?? "";
        const gb = entityGroupMap.get(b) ?? "";
        if (ga !== gb) return ga.localeCompare(gb);
        return (adj.get(b)?.size ?? 0) - (adj.get(a)?.size ?? 0);
      });
      if (row.length <= maxCols) {
        rows.push(row);
      } else {
        for (let i = 0; i < row.length; i += maxCols) {
          rows.push(row.slice(i, i + maxCols));
        }
      }
    }

    // Barycenter sweeps to minimize edge crossings while keeping visual groups together
    const colIndex = new Map<string, number>();
    const refreshCols = () => {
      colIndex.clear();
      for (const row of rows) {
        row.forEach((id, idx) => colIndex.set(id, idx));
      }
    };
    refreshCols();

    for (let pass = 0; pass < 3; pass += 1) {
      for (let r = 1; r < rows.length; r += 1) {
        const prevSet = new Set(rows[r - 1]);
        rows[r].sort((a, b) => {
          const bary = (id: string) => {
            const linked = Array.from(adj.get(id) ?? []).filter((n) =>
              prevSet.has(n),
            );
            if (linked.length === 0) return colIndex.get(id) ?? 0;
            return (
              linked.reduce((s, n) => s + (colIndex.get(n) ?? 0), 0) /
              linked.length
            );
          };
          return bary(a) - bary(b);
        });
        refreshCols();
      }
      for (let r = rows.length - 2; r >= 0; r -= 1) {
        const nextSet = new Set(rows[r + 1]);
        rows[r].sort((a, b) => {
          const bary = (id: string) => {
            const linked = Array.from(adj.get(id) ?? []).filter((n) =>
              nextSet.has(n),
            );
            if (linked.length === 0) return colIndex.get(id) ?? 0;
            return (
              linked.reduce((s, n) => s + (colIndex.get(n) ?? 0), 0) /
              linked.length
            );
          };
          return bary(a) - bary(b);
        });
        refreshCols();
      }
    }

    // Center narrower rows relative to the widest row in this component
    const maxRowCount = Math.max(...rows.map((r) => r.length), 1);
    let compCursorY = globalCursorY;

    for (const row of rows) {
      const rowOffsetX = ((maxRowCount - row.length) * COL_GAP) / 2;
      let maxRowH = 120;
      row.forEach((id, idx) => {
        const size = entitySizes.get(id)!;
        maxRowH = Math.max(maxRowH, size.height);
        entityPositions.set(id, {
          x: Math.round(START_X + rowOffsetX + idx * COL_GAP),
          y: Math.round(compCursorY),
        });
      });
      compCursorY += maxRowH + ROW_MARGIN;
    }

    globalCursorY = compCursorY + COMP_GAP_Y - ROW_MARGIN;
  }

  // Center single-parent inheritance roots cleanly over their children when possible
  for (const inh of mcd.inheritances) {
    const parentPos = entityPositions.get(inh.parentEntityId);
    const childPositions = inh.childEntityIds
      .map((id) => entityPositions.get(id))
      .filter((p): p is Position => p !== undefined);
    if (!parentPos || childPositions.length < 2) continue;

    // Only center if parent is alone on its row
    const sameRowPeers = mcd.entities.filter(
      (e) =>
        e.id !== inh.parentEntityId &&
        Math.abs((entityPositions.get(e.id)?.y ?? -9999) - parentPos.y) < 10,
    );
    if (sameRowPeers.length === 0) {
      const avgChildX =
        childPositions.reduce((sum, p) => sum + p.x, 0) / childPositions.length;
      entityPositions.set(inh.parentEntityId, {
        x: Math.round(avgChildX),
        y: parentPos.y,
      });
    }
  }

  const entities = mcd.entities.map((entity) => ({
    ...entity,
    position: entityPositions.get(entity.id) ?? entity.position,
  }));

  // Build entity obstacle rectangles for collision-free placement of associations & constraints
  const entityObstacles: NodeRect[] = entities.map((e) => {
    const size = entitySizes.get(e.id)!;
    return {
      id: `entity:${e.id}`,
      x: e.position.x,
      y: e.position.y,
      width: size.width,
      height: size.height,
      padding: 26,
    };
  });

  // 5. Position inheritances cleanly between parent bottom and children top
  const inheritances = mcd.inheritances.map((inh) => {
    const parentPos = entityPositions.get(inh.parentEntityId);
    const parentSize = entitySizes.get(inh.parentEntityId);
    const childPositions = inh.childEntityIds
      .map((id) => entityPositions.get(id))
      .filter((p): p is Position => p !== undefined);

    if (!parentPos || !parentSize || childPositions.length === 0) {
      return inh;
    }

    const avgChildCenterX =
      childPositions.reduce((sum, p) => sum + p.x + 122, 0) /
      childPositions.length;
    const minChildY = Math.min(...childPositions.map((p) => p.y));
    const parentBottomY = parentPos.y + parentSize.height;

    return {
      ...inh,
      position: {
        x: Math.round((parentPos.x + parentSize.width / 2 + avgChildCenterX) / 2 - 27),
        y: Math.round((parentBottomY + minChildY) / 2 - 20),
      },
    };
  });

  // 6. Position associations collision-free around the midpoint of their connected entities
  const placedAssocObstacles: NodeRect[] = [];
  const associations = mcd.associations.map((assoc, idx) => {
    const size = estimateAssocSize(assoc);
    const linked = assoc.links
      .map((l) => entityPositions.get(l.entityId))
      .filter((p): p is Position => p !== undefined);

    const desired: Position =
      linked.length === 0
        ? { x: START_X + idx * 190, y: Math.round(globalCursorY) }
        : computeAssociationAutoPosition(assoc, entities);

    const safePos = findFreeSpawnPosition(
      desired,
      size.width,
      size.height,
      [...entityObstacles, ...placedAssocObstacles],
      22,
    );

    placedAssocObstacles.push({
      id: `association:${assoc.id}`,
      x: safePos.x,
      y: safePos.y,
      width: size.width,
      height: size.height,
      padding: 20,
    });

    return {
      ...assoc,
      manualPosition: false,
      position: safePos,
    };
  });

  // 7. Position logical constraints near the midpoint of their linked associations, collision-free
  const assocPosMap = new Map(associations.map((a) => [a.id, a.position]));
  const placedConstraintObstacles: NodeRect[] = [];
  const constraints = (mcd.constraints ?? []).map((cst, idx) => {
    const linked = cst.associationIds
      .map((id) => assocPosMap.get(id))
      .filter((p): p is Position => p !== undefined);

    const desired: Position =
      linked.length === 0
        ? { x: START_X + idx * 110, y: Math.round(globalCursorY + 80) }
        : {
            x: Math.round(
              linked.reduce((sum, p) => sum + p.x, 0) / linked.length + 24,
            ),
            y: Math.round(
              linked.reduce((sum, p) => sum + p.y, 0) / linked.length + 58,
            ),
          };

    const safePos = findFreeSpawnPosition(
      desired,
      62,
      38,
      [...entityObstacles, ...placedAssocObstacles, ...placedConstraintObstacles],
      18,
    );

    placedConstraintObstacles.push({
      id: `constraint:${cst.id}`,
      x: safePos.x,
      y: safePos.y,
      width: 62,
      height: 38,
      padding: 16,
    });

    return {
      ...cst,
      position: safePos,
    };
  });

  // 8. Auto-refit visual groups around their member entities
  const groups: McdGroup[] = mcd.groups.map((grp) => {
    const members = Array.from(groupMembers.get(grp.id) ?? []);
    if (members.length === 0) return grp;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const entId of members) {
      const pos = entityPositions.get(entId);
      const size = entitySizes.get(entId);
      if (!pos || !size) continue;
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + size.width);
      maxY = Math.max(maxY, pos.y + size.height);
    }

    if (!Number.isFinite(minX)) return grp;

    const PAD_X = 36;
    const PAD_TOP = 44;
    const PAD_BOTTOM = 30;

    return {
      ...grp,
      position: {
        x: Math.round(minX - PAD_X),
        y: Math.round(minY - PAD_TOP),
      },
      width: Math.max(220, Math.round(maxX - minX + PAD_X * 2)),
      height: Math.max(150, Math.round(maxY - minY + PAD_TOP + PAD_BOTTOM)),
    };
  });

  return {
    ...mcd,
    entities,
    associations,
    inheritances,
    constraints,
    groups,
  };
}
