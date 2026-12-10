import {
  ensureUniqueName,
  isCardinalityMany,
  normalizeIdentifier,
} from "./identifiers";
import { createDefaultMldOptions } from "./serialization";
import type {
  FkNamingConvention,
  InheritanceStrategy,
  McdAssociation,
  McdAssociationLink,
  McdAttribute,
  McdEntity,
  McdInheritance,
  McdModel,
  MldCheckConstraint,
  MldColumn,
  MldForeignKey,
  MldIndexSpec,
  MldModel,
  MldOptions,
  MldTable,
  ReferentialAction,
} from "./types";

interface MutableTable {
  id: string;
  sourceKind: "entity" | "association";
  sourceId: string;
  name: string;
  position: { x: number; y: number };
  columns: MldColumn[];
  columnNames: Set<string>;
  primaryKey: string[];
  foreignKeys: MldForeignKey[];
  fkNames: Set<string>;
  indexes: MldIndexSpec[];
  checkConstraints: MldCheckConstraint[];
  comment?: string;
}

function makeColumnFromAttribute(
  attr: McdAttribute,
  snakeCase: boolean,
  existingNames: Set<string>,
  overrides?: Partial<MldColumn>,
): MldColumn {
  const baseName = normalizeIdentifier(attr.name, snakeCase);
  const name = ensureUniqueName(baseName, existingNames);
  const isPrimaryKey = overrides?.isPrimaryKey ?? attr.isPrimaryKey;
  return {
    id: `${attr.id}:${name}`,
    name,
    sourceAttributeId: attr.id,
    type: attr.type,
    length: attr.length,
    scale: attr.scale,
    isPrimaryKey,
    isForeignKey: false,
    isAutoIncrement: attr.isAutoIncrement,
    isNullable: isPrimaryKey ? false : (overrides?.isNullable ?? attr.isNullable),
    isUnique: attr.isUnique,
    defaultValue: attr.defaultValue,
    comment: attr.comment,
    ...overrides,
  };
}

function computeFkColumnName(params: {
  targetTableName: string;
  targetPkColumnName: string;
  isCompositePk: boolean;
  role?: string;
  convention: FkNamingConvention;
  snakeCase: boolean;
  explicitOverride?: string;
}): string {
  const {
    targetTableName,
    targetPkColumnName,
    isCompositePk,
    role,
    convention,
    snakeCase,
    explicitOverride,
  } = params;

  if (explicitOverride && !isCompositePk) {
    return normalizeIdentifier(explicitOverride, snakeCase);
  }

  const normalizedRole = role ? normalizeIdentifier(role, snakeCase) : "";
  const base =
    convention === "role_or_entity_id" && normalizedRole
      ? normalizedRole
      : targetTableName;

  const isStandardId =
    targetPkColumnName === "id" ||
    targetPkColumnName === `id_${targetTableName}` ||
    targetPkColumnName === `${targetTableName}_id`;

  if (!isCompositePk && isStandardId) {
    if (convention === "id_entity") {
      return `id_${base}`;
    }
    return `${base}_id`;
  }

  // Composite PK or custom semantic PK column name (e.g. code_iso, numero_ligne)
  if (
    targetPkColumnName.startsWith(`${base}_`) ||
    targetPkColumnName.endsWith(`_${base}`)
  ) {
    return targetPkColumnName;
  }

  return `${base}_${targetPkColumnName}`;
}

function getTablePrimaryKeyColumns(table: MutableTable): MldColumn[] {
  const byName = new Map(table.columns.map((col) => [col.name, col]));
  return table.primaryKey
    .map((pkName) => byName.get(pkName))
    .filter((col): col is MldColumn => Boolean(col));
}

function addForeignKeyMigration(params: {
  holder: MutableTable;
  target: MutableTable;
  role?: string;
  asPrimaryKey: boolean;
  prependPk?: boolean;
  isNullable: boolean;
  isUnique?: boolean;
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
  convention: FkNamingConvention;
  snakeCase: boolean;
  explicitFkColumnName?: string;
}): string[] {
  const {
    holder,
    target,
    role,
    asPrimaryKey,
    prependPk = false,
    isNullable,
    isUnique = false,
    onDelete,
    onUpdate,
    convention,
    snakeCase,
    explicitFkColumnName,
  } = params;

  const targetPkCols = getTablePrimaryKeyColumns(target);
  if (targetPkCols.length === 0) {
    return [];
  }

  const isCompositePk = targetPkCols.length > 1;
  const roleSuffix = role ? `_${normalizeIdentifier(role, snakeCase)}` : "";
  const desiredFkName = `fk_${holder.name}_${target.name}${roleSuffix}`;
  const constraintName = ensureUniqueName(desiredFkName, holder.fkNames);

  const fkColNames: string[] = [];
  const targetColNames: string[] = [];
  const createdColumns: MldColumn[] = [];

  for (const pkCol of targetPkCols) {
    const desiredColName = computeFkColumnName({
      targetTableName: target.name,
      targetPkColumnName: pkCol.name,
      isCompositePk,
      role,
      convention,
      snakeCase,
      explicitOverride: explicitFkColumnName,
    });

    const colName = ensureUniqueName(desiredColName, holder.columnNames);
    fkColNames.push(colName);
    targetColNames.push(pkCol.name);

    const newCol: MldColumn = {
      id: `fk:${holder.id}:${target.id}:${colName}`,
      name: colName,
      type: pkCol.type,
      length: pkCol.length,
      scale: pkCol.scale,
      isPrimaryKey: asPrimaryKey,
      isForeignKey: true,
      isAutoIncrement: false,
      isNullable: asPrimaryKey ? false : isNullable,
      isUnique: !isCompositePk && isUnique ? true : undefined,
      references: {
        tableId: target.id,
        tableName: target.name,
        columnName: pkCol.name,
        constraintName,
        onDelete,
        onUpdate,
      },
    };

    createdColumns.push(newCol);
  }

  if (prependPk) {
    holder.columns.unshift(...createdColumns);
    holder.primaryKey.unshift(...fkColNames);
  } else {
    holder.columns.push(...createdColumns);
    if (asPrimaryKey) {
      holder.primaryKey.push(...fkColNames);
    }
  }

  holder.foreignKeys.push({
    name: constraintName,
    columns: fkColNames,
    targetTableId: target.id,
    targetTableName: target.name,
    targetColumns: targetColNames,
    onDelete,
    onUpdate,
  });

  if (isCompositePk && isUnique) {
    holder.indexes.push({
      name: `uq_${holder.name}_${fkColNames.join("_")}`,
      columns: fkColNames,
      isUnique: true,
    });
  }

  return fkColNames;
}

function getEffectiveStrategy(
  inheritance: McdInheritance,
  options: MldOptions,
): InheritanceStrategy {
  return inheritance.strategy ?? options.defaultInheritanceStrategy;
}

function resolveInheritanceOrder(
  inheritances: McdInheritance[],
): McdInheritance[] {
  const childToInheritance = new Map<string, McdInheritance>();
  for (const inh of inheritances) {
    for (const childId of inh.childEntityIds) {
      childToInheritance.set(childId, inh);
    }
  }

  const ordered: McdInheritance[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();

  function visit(inh: McdInheritance) {
    if (visited.has(inh.id) || visiting.has(inh.id)) {
      return;
    }
    visiting.add(inh.id);
    const parentInh = childToInheritance.get(inh.parentEntityId);
    if (parentInh) {
      visit(parentInh);
    }
    visiting.delete(inh.id);
    visited.add(inh.id);
    ordered.push(inh);
  }

  for (const inh of inheritances) {
    visit(inh);
  }

  return ordered;
}

function isPrefixOf(prefix: string[], full: string[]): boolean {
  if (prefix.length === 0 || prefix.length > full.length) {
    return false;
  }
  return prefix.every((col, index) => full[index] === col);
}

/**
 * Transforms a Merise MCD into a relational MLD model, preserving manual table positions
 * and transformation options (inheritance strategies, FK naming, ON DELETE/ON UPDATE, indexes).
 */
export function transformMcdToMld(
  mcd: McdModel,
  partialOptions?: Partial<MldOptions>,
): MldModel {
  const defaults = createDefaultMldOptions();
  const options: MldOptions = {
    ...defaults,
    ...partialOptions,
    tableOverrides: {
      ...defaults.tableOverrides,
      ...(partialOptions?.tableOverrides ?? {}),
    },
    relationOverrides: {
      ...defaults.relationOverrides,
      ...(partialOptions?.relationOverrides ?? {}),
    },
  };

  const snakeCase = options.snakeCaseIdentifiers;
  const entityMap = new Map(mcd.entities.map((e) => [e.id, e]));
  const tableMap = new Map<string, MutableTable>();
  const usedTableNames = new Set<string>();

  // Maps an MCD entityId to the actual MLD table ID(s) that represent it.
  // - Normal / joined: [entityId]
  // - Single table child: [rootParentTableId]
  // - Table per class abstract total parent: [child1, child2, ...]
  const entityToTableIds = new Map<string, string[]>();

  const orderedInheritances = resolveInheritanceOrder(mcd.inheritances);
  const singleTableChildren = new Set<string>();
  const omittedAbstractParents = new Set<string>();

  for (const inh of orderedInheritances) {
    const strategy = getEffectiveStrategy(inh, options);
    if (strategy === "single_table") {
      for (const childId of inh.childEntityIds) {
        if (entityMap.has(childId) && childId !== inh.parentEntityId) {
          singleTableChildren.add(childId);
        }
      }
    } else if (
      strategy === "table_per_class" &&
      (inh.constraint === "T" || inh.constraint === "XT")
    ) {
      const validChildren = inh.childEntityIds.filter(
        (id) => entityMap.has(id) && id !== inh.parentEntityId,
      );
      if (validChildren.length > 0) {
        omittedAbstractParents.add(inh.parentEntityId);
      }
    }
  }

  // Step 1: Create base tables for concrete entities
  for (const entity of mcd.entities) {
    if (singleTableChildren.has(entity.id) || omittedAbstractParents.has(entity.id)) {
      continue;
    }

    const override = options.tableOverrides[entity.id];
    const desiredName = normalizeIdentifier(
      override?.tableName ?? entity.name,
      snakeCase,
    );
    const tableName = ensureUniqueName(desiredName, usedTableNames);

    const table: MutableTable = {
      id: entity.id,
      sourceKind: "entity",
      sourceId: entity.id,
      name: tableName,
      position: override?.position ?? { ...entity.position },
      columns: [],
      columnNames: new Set<string>(),
      primaryKey: [],
      foreignKeys: [],
      fkNames: new Set<string>(),
      indexes: [],
      checkConstraints: [],
      comment: entity.comment,
    };

    for (const attr of entity.attributes) {
      const col = makeColumnFromAttribute(attr, snakeCase, table.columnNames);
      table.columns.push(col);
      if (col.isPrimaryKey) {
        table.primaryKey.push(col.name);
      }
    }

    tableMap.set(entity.id, table);
    entityToTableIds.set(entity.id, [entity.id]);
  }

  // Helper to resolve all parent attributes (for table_per_class multi-level)
  const parentAttributesCache = new Map<string, McdAttribute[]>();
  const getInheritedAttributes = (entityId: string): McdAttribute[] => {
    if (parentAttributesCache.has(entityId)) {
      return parentAttributesCache.get(entityId)!;
    }
    const entity = entityMap.get(entityId);
    if (!entity) return [];
    const attrs = [...entity.attributes];
    parentAttributesCache.set(entityId, attrs);
    return attrs;
  };

  // Step 2: Apply inheritance hierarchies in topological order
  for (const inh of orderedInheritances) {
    const parentEntity = entityMap.get(inh.parentEntityId);
    if (!parentEntity) continue;

    const strategy = getEffectiveStrategy(inh, options);
    const validChildren = inh.childEntityIds
      .map((id) => entityMap.get(id))
      .filter(
        (child): child is McdEntity =>
          child !== undefined && child.id !== parentEntity.id,
      );

    if (validChildren.length === 0) continue;

    if (strategy === "single_table") {
      // Find root table for parent (supports multi-level single_table)
      const parentTableIds = entityToTableIds.get(parentEntity.id) ?? [];
      const rootTable = parentTableIds[0] ? tableMap.get(parentTableIds[0]) : undefined;
      if (!rootTable) continue;

      // Add discriminator column once per single-table root
      const desiredDiscName = normalizeIdentifier(
        inh.discriminatorColumn ?? `type_${parentEntity.name}`,
        snakeCase,
      );
      if (!rootTable.columnNames.has(desiredDiscName)) {
        rootTable.columnNames.add(desiredDiscName);
        rootTable.columns.push({
          id: `disc:${inh.id}:${desiredDiscName}`,
          name: desiredDiscName,
          type: "VARCHAR",
          length: 50,
          isPrimaryKey: false,
          isForeignKey: false,
          isNullable: false,
          comment: `Discriminant d'héritage (${inh.constraint})`,
        });
      }

      for (const child of validChildren) {
        entityToTableIds.set(child.id, [rootTable.id]);
        for (const attr of child.attributes) {
          if (attr.isPrimaryKey) continue;
          const col = makeColumnFromAttribute(attr, snakeCase, rootTable.columnNames, {
            isPrimaryKey: false,
            isNullable: true,
          });
          rootTable.columns.push(col);
        }
      }
    } else if (strategy === "joined") {
      const parentTableIds = entityToTableIds.get(parentEntity.id) ?? [];
      const parentTable = parentTableIds[0] ? tableMap.get(parentTableIds[0]) : undefined;
      if (!parentTable) continue;

      for (const child of validChildren) {
        const childTable = tableMap.get(child.id);
        if (!childTable) continue;

        // In joined inheritance, child PK is the parent PK (and FK referencing parent)
        addForeignKeyMigration({
          holder: childTable,
          target: parentTable,
          asPrimaryKey: true,
          prependPk: true,
          isNullable: false,
          onDelete: "CASCADE",
          onUpdate: options.defaultOnUpdate,
          convention: options.fkNamingConvention,
          snakeCase,
        });
      }
    } else if (strategy === "table_per_class") {
      const parentAttrs = getInheritedAttributes(parentEntity.id);
      const concreteTargetIds: string[] = [];

      for (const child of validChildren) {
        const childTable = tableMap.get(child.id);
        if (!childTable) continue;
        concreteTargetIds.push(childTable.id);

        // Prepend parent attributes that aren't already defined on child
        const prependedCols: MldColumn[] = [];
        const prependedPks: string[] = [];
        for (const parentAttr of parentAttrs) {
          const desired = normalizeIdentifier(parentAttr.name, snakeCase);
          if (childTable.columnNames.has(desired)) continue;
          const col = makeColumnFromAttribute(
            parentAttr,
            snakeCase,
            childTable.columnNames,
          );
          prependedCols.push(col);
          if (col.isPrimaryKey) {
            prependedPks.push(col.name);
          }
        }
        childTable.columns.unshift(...prependedCols);
        childTable.primaryKey.unshift(...prependedPks);

        // Update cache so grandchildren inherit parent + child attributes
        parentAttributesCache.set(child.id, [...parentAttrs, ...child.attributes]);
      }

      if (omittedAbstractParents.has(parentEntity.id)) {
        entityToTableIds.set(parentEntity.id, concreteTargetIds);
      }
    }
  }

  // Helper to resolve table(s) for an entityId
  const resolveTablesForEntity = (entityId: string): MutableTable[] => {
    const ids = entityToTableIds.get(entityId) ?? [];
    return ids
      .map((id) => tableMap.get(id))
      .filter((t): t is MutableTable => Boolean(t));
  };

  // Step 3: Process relative identifiers (weak entities) in topological order
  // Also record which table & FK columns each association produced (for logical constraint CHECK generation)
  const assocFkMap = new Map<
    string,
    Array<{ tableId: string; columns: string[] }>
  >();
  const recordAssocFk = (
    assocId: string,
    tableId: string,
    columns: string[],
  ) => {
    if (columns.length === 0) return;
    const list = assocFkMap.get(assocId) ?? [];
    list.push({ tableId, columns });
    assocFkMap.set(assocId, list);
  };

  const relativeAssociations: Array<{
    assoc: McdAssociation;
    weakLink: McdAssociationLink;
    ownerLink: McdAssociationLink;
  }> = [];
  const regularAssociations: McdAssociation[] = [];

  for (const assoc of mcd.associations) {
    if (assoc.links.length === 2) {
      const [first, second] = assoc.links;
      if (first.isRelativeIdentifier && !isCardinalityMany(first.cardinality.max)) {
        relativeAssociations.push({ assoc, weakLink: first, ownerLink: second });
        continue;
      }
      if (second.isRelativeIdentifier && !isCardinalityMany(second.cardinality.max)) {
        relativeAssociations.push({ assoc, weakLink: second, ownerLink: first });
        continue;
      }
    }
    regularAssociations.push(assoc);
  }

  // Topological sort of weak entities (owner resolved before weak entity)
  const resolvedRelAssocIds = new Set<string>();
  const ownerToRel = new Map<string, typeof relativeAssociations>();
  for (const rel of relativeAssociations) {
    const list = ownerToRel.get(rel.weakLink.entityId) ?? [];
    list.push(rel);
    ownerToRel.set(rel.weakLink.entityId, list);
  }

  const visitRel = (
    rel: (typeof relativeAssociations)[number],
    stack: Set<string>,
  ) => {
    if (resolvedRelAssocIds.has(rel.assoc.id) || stack.has(rel.assoc.id)) {
      return;
    }
    stack.add(rel.assoc.id);
    // Ensure owner's own relative identifiers are applied first
    const ownerRels = ownerToRel.get(rel.ownerLink.entityId) ?? [];
    for (const parentRel of ownerRels) {
      visitRel(parentRel, stack);
    }
    stack.delete(rel.assoc.id);
    resolvedRelAssocIds.add(rel.assoc.id);

    const weakTables = resolveTablesForEntity(rel.weakLink.entityId);
    const ownerTables = resolveTablesForEntity(rel.ownerLink.entityId);
    const relOverride = options.relationOverrides[rel.assoc.id];

    for (const weakTable of weakTables) {
      for (const ownerTable of ownerTables) {
        const fkCols = addForeignKeyMigration({
          holder: weakTable,
          target: ownerTable,
          role: rel.ownerLink.role ?? rel.weakLink.role,
          asPrimaryKey: true,
          prependPk: true,
          isNullable: false,
          onDelete: relOverride?.onDelete ?? "CASCADE",
          onUpdate: relOverride?.onUpdate ?? options.defaultOnUpdate,
          convention: options.fkNamingConvention,
          snakeCase,
          explicitFkColumnName:
            relOverride?.fkColumnName ??
            rel.ownerLink.fkColumnName ??
            rel.weakLink.fkColumnName,
        });
        recordAssocFk(rel.assoc.id, weakTable.id, fkCols);

        for (const attr of rel.assoc.attributes) {
          const col = makeColumnFromAttribute(attr, snakeCase, weakTable.columnNames, {
            isPrimaryKey: false,
          });
          weakTable.columns.push(col);
        }
      }
    }
  };

  for (const rel of relativeAssociations) {
    visitRel(rel, new Set());
  }

  // Step 4: Transform regular associations (1-N, 1-1, N-N, N-ary, reflexive)
  for (const assoc of regularAssociations) {
    if (assoc.links.length < 2) continue;

    const validLinks = assoc.links.filter(
      (link) => resolveTablesForEntity(link.entityId).length > 0,
    );
    if (validLinks.length < 2) continue;

    const relOverride = options.relationOverrides[assoc.id];

    const isBinary = validLinks.length === 2;
    const [linkA, linkB] = validLinks;
    const aMany = isBinary ? isCardinalityMany(linkA.cardinality.max) : true;
    const bMany = isBinary ? isCardinalityMany(linkB.cardinality.max) : true;

    // Case A: N-ary (>= 3 links) OR Many-to-Many (N-N) -> Associative Table
    if (!isBinary || (aMany && bMany)) {
      const tableOverride = options.tableOverrides[assoc.id];
      const desiredName = normalizeIdentifier(
        tableOverride?.tableName ?? assoc.name,
        snakeCase,
      );
      const tableName = ensureUniqueName(desiredName, usedTableNames);

      const joinTable: MutableTable = {
        id: assoc.id,
        sourceKind: "association",
        sourceId: assoc.id,
        name: tableName,
        position: tableOverride?.position ?? { ...assoc.position },
        columns: [],
        columnNames: new Set<string>(),
        primaryKey: [],
        foreignKeys: [],
        fkNames: new Set<string>(),
        indexes: [],
        checkConstraints: [],
        comment: assoc.comment,
      };

      for (const link of validLinks) {
        const targetTables = resolveTablesForEntity(link.entityId);
        // For associative tables referencing an abstract parent (table_per_class), link first or each
        for (const targetTable of targetTables) {
          addForeignKeyMigration({
            holder: joinTable,
            target: targetTable,
            role: link.role,
            asPrimaryKey: true,
            isNullable: false,
            onDelete: relOverride?.onDelete ?? "CASCADE",
            onUpdate: relOverride?.onUpdate ?? options.defaultOnUpdate,
            convention: options.fkNamingConvention,
            snakeCase,
            explicitFkColumnName: link.fkColumnName,
          });
        }
      }

      for (const attr of assoc.attributes) {
        const col = makeColumnFromAttribute(attr, snakeCase, joinTable.columnNames, {
          isPrimaryKey: false,
        });
        joinTable.columns.push(col);
      }

      tableMap.set(joinTable.id, joinTable);
      continue;
    }

    // Case B: Binary 1-to-N (exactly one side has max=1, other side has max=n)
    if (aMany !== bMany) {
      const fkHolderLink = aMany ? linkB : linkA;
      const targetLink = aMany ? linkA : linkB;

      const holderTables = resolveTablesForEntity(fkHolderLink.entityId);
      const targetTables = resolveTablesForEntity(targetLink.entityId);
      const isNullable = fkHolderLink.cardinality.min.trim() === "0";
      const isReflexive = fkHolderLink.entityId === targetLink.entityId;
      const effectiveRole =
        targetLink.role ??
        fkHolderLink.role ??
        (isReflexive ? "parent" : undefined);

      for (const holderTable of holderTables) {
        for (const targetTable of targetTables) {
          const fkCols = addForeignKeyMigration({
            holder: holderTable,
            target: targetTable,
            role: effectiveRole,
            asPrimaryKey: false,
            isNullable: targetTables.length > 1 ? true : isNullable,
            onDelete:
              relOverride?.onDelete ??
              (isNullable ? "SET NULL" : options.defaultOnDelete),
            onUpdate: relOverride?.onUpdate ?? options.defaultOnUpdate,
            convention: options.fkNamingConvention,
            snakeCase,
            explicitFkColumnName:
              relOverride?.fkColumnName ??
              targetLink.fkColumnName ??
              fkHolderLink.fkColumnName,
          });
          recordAssocFk(assoc.id, holderTable.id, fkCols);

          for (const attr of assoc.attributes) {
            const col = makeColumnFromAttribute(
              attr,
              snakeCase,
              holderTable.columnNames,
              { isPrimaryKey: false },
            );
            holderTable.columns.push(col);
          }
        }
      }
      continue;
    }

    // Case C: Binary 1-to-1 (both sides have max=1)
    let holderLink: McdAssociationLink;
    let targetLink: McdAssociationLink;

    if (assoc.preferredFkTargetEntityId === linkA.entityId) {
      holderLink = linkA;
      targetLink = linkB;
    } else if (assoc.preferredFkTargetEntityId === linkB.entityId) {
      holderLink = linkB;
      targetLink = linkA;
    } else if (
      linkA.cardinality.min.trim() === "0" &&
      linkB.cardinality.min.trim() !== "0"
    ) {
      holderLink = linkA;
      targetLink = linkB;
    } else {
      holderLink = linkB;
      targetLink = linkA;
    }

    const holderTables = resolveTablesForEntity(holderLink.entityId);
    const targetTables = resolveTablesForEntity(targetLink.entityId);
    const isNullable = holderLink.cardinality.min.trim() === "0";
    const isReflexive = holderLink.entityId === targetLink.entityId;
    const effectiveRole =
      targetLink.role ?? holderLink.role ?? (isReflexive ? "ref" : undefined);

    for (const holderTable of holderTables) {
      for (const targetTable of targetTables) {
        const fkCols = addForeignKeyMigration({
          holder: holderTable,
          target: targetTable,
          role: effectiveRole,
          asPrimaryKey: false,
          isNullable: targetTables.length > 1 ? true : isNullable,
          isUnique: true,
          onDelete:
            relOverride?.onDelete ??
            (isNullable ? "SET NULL" : options.defaultOnDelete),
          onUpdate: relOverride?.onUpdate ?? options.defaultOnUpdate,
          convention: options.fkNamingConvention,
          snakeCase,
          explicitFkColumnName:
            relOverride?.fkColumnName ??
            targetLink.fkColumnName ??
            holderLink.fkColumnName,
        });
        recordAssocFk(assoc.id, holderTable.id, fkCols);

        for (const attr of assoc.attributes) {
          const col = makeColumnFromAttribute(
            attr,
            snakeCase,
            holderTable.columnNames,
            { isPrimaryKey: false },
          );
          holderTable.columns.push(col);
        }
      }
    }
  }

  // Step 4.5: Translate logical inter-association constraints into SQL CHECK constraints or notes
  const constraintNotes: string[] = [];
  const assocById = new Map(mcd.associations.map((a) => [a.id, a]));
  const checkNamesByTable = new Map<string, Set<string>>();

  const colGroupPresent = (cols: string[]) =>
    cols.length === 1
      ? `${cols[0]} IS NOT NULL`
      : `(${cols.map((c) => `${c} IS NOT NULL`).join(" AND ")})`;

  const colGroupNull = (cols: string[]) =>
    cols.length === 1
      ? `${cols[0]} IS NULL`
      : `(${cols.map((c) => `${c} IS NULL`).join(" AND ")})`;

  for (const constraint of mcd.constraints ?? []) {
    const uniqueAssocIds = Array.from(new Set(constraint.associationIds));
    if (uniqueAssocIds.length < 2) continue;

    const assocNames = uniqueAssocIds.map(
      (id) => assocById.get(id)?.name ?? id,
    );

    // Check if every linked association migrated FK column(s) into a single common table
    const entries = uniqueAssocIds.map((id) => ({
      assocId: id,
      fks: assocFkMap.get(id) ?? [],
    }));

    const commonTableIds = entries.every((e) => e.fks.length > 0)
      ? entries[0].fks
          .map((fk) => fk.tableId)
          .filter((tid) =>
            entries.every((e) => e.fks.some((fk) => fk.tableId === tid)),
          )
      : [];

    if (commonTableIds.length === 1) {
      const targetTable = tableMap.get(commonTableIds[0]);
      if (targetTable) {
        const groups = entries.map(
          (e) => e.fks.find((fk) => fk.tableId === targetTable.id)!.columns,
        );

        let expression = "";
        if (constraint.operator === "XOR") {
          expression = `(${groups.map((g) => `CASE WHEN ${colGroupPresent(g)} THEN 1 ELSE 0 END`).join(" + ")}) = 1`;
        } else if (constraint.operator === "EXCLUSION") {
          expression = `(${groups.map((g) => `CASE WHEN ${colGroupPresent(g)} THEN 1 ELSE 0 END`).join(" + ")}) <= 1`;
        } else if (constraint.operator === "OR") {
          expression = groups.map((g) => colGroupPresent(g)).join(" OR ");
        } else if (constraint.operator === "AND") {
          expression = `(${groups.map((g) => colGroupPresent(g)).join(" AND ")}) OR (${groups.map((g) => colGroupNull(g)).join(" AND ")})`;
        } else if (constraint.operator === "INCLUSION") {
          const srcIdx = Math.max(
            0,
            uniqueAssocIds.indexOf(
              constraint.sourceAssociationId ?? uniqueAssocIds[0],
            ),
          );
          const srcGroup = groups[srcIdx];
          const targetGroups = groups.filter((_, i) => i !== srcIdx);
          expression = `${colGroupNull(srcGroup)} OR (${targetGroups.map((g) => colGroupPresent(g)).join(" AND ")})`;
        }

        if (expression) {
          const used =
            checkNamesByTable.get(targetTable.id) ?? new Set<string>();
          checkNamesByTable.set(targetTable.id, used);
          const opSlug = constraint.operator.toLowerCase();
          const checkName = ensureUniqueName(
            `ck_${targetTable.name}_${opSlug}`,
            used,
          );
          targetTable.checkConstraints.push({
            name: checkName,
            expression,
            comment: `Contrainte logique ${constraint.operator} (${assocNames.join(", ")})`,
          });
          continue;
        }
      }
    }

    // Multi-table / N-N constraint: emit descriptive SQL note (requires trigger)
    constraintNotes.push(
      `Contrainte logique ${constraint.operator} sur (${assocNames.join(", ")}) — à appliquer via trigger SQL (associations multi-tables / N-N).`,
    );
  }

  // Step 5: Auto-index foreign keys & merge custom table indexes
  const tables: MldTable[] = [];

  for (const table of tableMap.values()) {
    const existingIndexNames = new Set(table.indexes.map((idx) => idx.name));

    if (options.autoIndexForeignKeys) {
      for (const fk of table.foreignKeys) {
        // Skip if FK columns are already covered as the leading prefix of PK
        if (isPrefixOf(fk.columns, table.primaryKey)) {
          continue;
        }
        // Skip if single-column FK already has UNIQUE constraint
        if (fk.columns.length === 1) {
          const col = table.columns.find((c) => c.name === fk.columns[0]);
          if (col?.isUnique) {
            continue;
          }
        }
        // Skip if already indexed with exact same columns
        const alreadyIndexed = table.indexes.some(
          (idx) =>
            idx.columns.length === fk.columns.length &&
            idx.columns.every((c, i) => c === fk.columns[i]),
        );
        if (alreadyIndexed) {
          continue;
        }

        const idxName = ensureUniqueName(
          `idx_${table.name}_${fk.columns.join("_")}`,
          existingIndexNames,
        );
        table.indexes.push({
          name: idxName,
          columns: [...fk.columns],
          isUnique: false,
        });
      }
    }

    // Merge user-configured custom indexes from tableOverrides
    const customIndexes = options.tableOverrides[table.sourceId]?.indexes ?? [];
    for (const customIdx of customIndexes) {
      const idxName = ensureUniqueName(customIdx.name, existingIndexNames);
      table.indexes.push({
        ...customIdx,
        name: idxName,
      });
    }

    tables.push({
      id: table.id,
      sourceKind: table.sourceKind,
      sourceId: table.sourceId,
      name: table.name,
      position: table.position,
      columns: table.columns,
      primaryKey: table.primaryKey,
      foreignKeys: table.foreignKeys,
      indexes: table.indexes,
      checkConstraints:
        table.checkConstraints.length > 0 ? table.checkConstraints : undefined,
      comment: table.comment,
    });
  }

  return {
    tables,
    ...(constraintNotes.length > 0 ? { constraintNotes } : {}),
  };
}
