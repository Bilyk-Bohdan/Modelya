import { normalizeIdentifier } from "./identifiers";
import { computeMcdAutoLayout } from "./layout";
import {
  ATTRIBUTE_DATA_TYPES,
  type AttributeDataType,
  type McdAssociation,
  type McdAttribute,
  type McdEntity,
  type McdModel,
} from "./types";

export interface ParsedRelationalColumn {
  name: string;
  normalizedName: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  explicitTargetTable?: string;
  type?: AttributeDataType;
  length?: number;
  scale?: number;
  isNullable?: boolean;
  isUnique?: boolean;
}

export interface ParsedRelationalTable {
  lineNumber: number;
  name: string;
  normalizedName: string;
  columns: ParsedRelationalColumn[];
}

export interface MldTextParseError {
  lineNumber: number;
  messageFr: string;
  messageEn: string;
  messageUk?: string;
}

export type MldTextParseResult =
  | { ok: true; tables: ParsedRelationalTable[] }
  | { ok: false; errors: MldTextParseError[] };

function splitTopLevelCommas(raw: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const ch of raw) {
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function inferAttributeType(
  colName: string,
  isPrimaryKey: boolean,
): { type: AttributeDataType; length?: number; scale?: number } {
  const lower = colName.toLowerCase();
  if (
    isPrimaryKey &&
    (lower === "id" || lower.startsWith("id_") || lower.endsWith("_id"))
  ) {
    return { type: "INT" };
  }
  if (lower.includes("uuid") || lower.includes("guid")) {
    return { type: "UUID" };
  }
  if (
    lower.includes("datetime") ||
    lower.includes("timestamp") ||
    lower.includes("date_heure") ||
    lower.includes("created") ||
    lower.includes("updated") ||
    lower.includes("inscription") ||
    lower.includes("commande") && lower.includes("date")
  ) {
    return { type: "DATETIME" };
  }
  if (lower === "date" || lower.startsWith("date_") || lower.endsWith("_date")) {
    return { type: "DATE" };
  }
  if (lower.includes("heure") || lower === "time") {
    return { type: "TIME" };
  }
  if (
    lower.includes("prix") ||
    lower.includes("montant") ||
    lower.includes("tarif") ||
    lower.includes("solde") ||
    lower.includes("taux") ||
    lower.includes("note") ||
    lower.includes("amount") ||
    lower.includes("price")
  ) {
    return { type: "DECIMAL", length: 10, scale: 2 };
  }
  if (
    lower.includes("quantite") ||
    lower.includes("qte") ||
    lower.includes("nombre") ||
    lower.startsWith("nb_") ||
    lower.includes("age") ||
    lower.includes("capacite") ||
    lower.includes("numero") ||
    lower.includes("count") ||
    lower.includes("stock") ||
    lower.includes("duree")
  ) {
    return { type: "INT" };
  }
  if (
    lower.startsWith("est_") ||
    lower.startsWith("is_") ||
    lower.startsWith("has_") ||
    lower === "actif" ||
    lower === "active"
  ) {
    return { type: "BOOLEAN" };
  }
  if (
    lower.includes("description") ||
    lower.includes("contenu") ||
    lower.includes("commentaire") ||
    lower.includes("bio") ||
    lower.includes("texte")
  ) {
    return { type: "TEXT" };
  }
  if (lower.includes("email") || lower.includes("mail")) {
    return { type: "VARCHAR", length: 255 };
  }
  return { type: "VARCHAR", length: 100 };
}

function parseTypeSpec(spec: string): {
  type?: AttributeDataType;
  length?: number;
  scale?: number;
  isNullable?: boolean;
  isUnique?: boolean;
  isPrimaryKey?: boolean;
} {
  const upper = spec.trim().toUpperCase();
  const isUnique = /\bUNIQUE\b/.test(upper);
  const isPrimaryKey = /\bPK\b|\bPRIMARY\s+KEY\b/.test(upper);
  const isNullable = /\bNULLABLE\b|\?/.test(upper)
    ? true
    : /\bNOT\s+NULL\b/.test(upper)
      ? false
      : undefined;

  const typeMatch = upper.match(
    /\b(INT|INTEGER|BIGINT|SMALLINT|DECIMAL|NUMERIC|FLOAT|DOUBLE|BOOLEAN|BOOL|VARCHAR|CHAR|TEXT|DATE|TIME|DATETIME|TIMESTAMP|UUID|JSON|BLOB)\b(?:\s*\(\s*(\d+)(?:\s*,\s*(\d+))?\s*\))?/,
  );

  let mappedType: AttributeDataType | undefined;
  let length: number | undefined;
  let scale: number | undefined;

  if (typeMatch) {
    const raw = typeMatch[1];
    if (raw === "INTEGER") mappedType = "INT";
    else if (raw === "NUMERIC") mappedType = "DECIMAL";
    else if (raw === "DOUBLE") mappedType = "FLOAT";
    else if (raw === "BOOL") mappedType = "BOOLEAN";
    else if ((ATTRIBUTE_DATA_TYPES as readonly string[]).includes(raw)) {
      mappedType = raw as AttributeDataType;
    }
    if (typeMatch[2]) length = Number(typeMatch[2]);
    if (typeMatch[3]) scale = Number(typeMatch[3]);
  }

  return { type: mappedType, length, scale, isNullable, isUnique, isPrimaryKey };
}

function parseColumnToken(token: string): ParsedRelationalColumn | null {
  let working = token.trim();
  if (!working) return null;

  let explicitTargetTable: string | undefined;
  const arrowIdx = working.indexOf("->");
  if (arrowIdx !== -1) {
    explicitTargetTable = working.slice(arrowIdx + 2).trim();
    working = working.slice(0, arrowIdx).trim();
  }

  let typeMeta: ReturnType<typeof parseTypeSpec> = {};
  const colonIdx = working.indexOf(":");
  if (colonIdx !== -1) {
    typeMeta = parseTypeSpec(working.slice(colonIdx + 1));
    working = working.slice(0, colonIdx).trim();
  }

  let isPrimaryKey = Boolean(typeMeta.isPrimaryKey);
  let isForeignKey = false;
  let isNullable = typeMeta.isNullable;

  // Support underlined markdown (__id__) or *id or #*id or *#id
  if (working.startsWith("__") && working.endsWith("__") && working.length > 4) {
    isPrimaryKey = true;
    working = working.slice(2, -2).trim();
  }

  // Peel leading * and # in any order
  while (working.startsWith("*") || working.startsWith("#")) {
    if (working.startsWith("*")) {
      isPrimaryKey = true;
      working = working.slice(1).trim();
    } else if (working.startsWith("#")) {
      isForeignKey = true;
      working = working.slice(1).trim();
    }
  }

  // Optional trailing ? for nullable or * for PK
  if (working.endsWith("?")) {
    isNullable = true;
    working = working.slice(0, -1).trim();
  }
  if (working.endsWith("*")) {
    isPrimaryKey = true;
    working = working.slice(0, -1).trim();
  }

  const name = working.trim();
  if (!name) return null;

  return {
    name,
    normalizedName: normalizeIdentifier(name, true),
    isPrimaryKey,
    isForeignKey,
    explicitTargetTable,
    type: typeMeta.type,
    length: typeMeta.length,
    scale: typeMeta.scale,
    isNullable,
    isUnique: typeMeta.isUnique,
  };
}

/**
 * Parses French Merise relational text notation:
 *   clients (id_client, nom, email)
 *   commandes (id_commande, date_commande, #id_client)
 */
export function parseMldRelationalText(text: string): MldTextParseResult {
  const lines = text.split(/\r?\n/);
  const tables: ParsedRelationalTable[] = [];
  const errors: MldTextParseError[] = [];
  const seenNames = new Set<string>();

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("--") || trimmed.startsWith("//")) {
      return;
    }

    const match = trimmed.match(/^([^(]+?)\s*\((.*)\)\s*;?\s*$/);
    if (!match) {
      errors.push({
        lineNumber,
        messageFr: `Ligne ${lineNumber} : format attendu « nom_table (col1, col2, #cle_etrangere) ».`,
        messageEn: `Line ${lineNumber}: expected format "table_name (col1, col2, #foreign_key)".`,
        messageUk: `Рядок ${lineNumber}: очікується формат «назва_таблиці (col1, col2, #зовнішній_ключ)».`,
      });
      return;
    }

    const rawTableName = match[1].trim();
    const rawCols = match[2].trim();
    const normalizedName = normalizeIdentifier(rawTableName, true);

    if (!normalizedName) {
      errors.push({
        lineNumber,
        messageFr: `Ligne ${lineNumber} : nom de table invalide.`,
        messageEn: `Line ${lineNumber}: invalid table name.`,
      });
      return;
    }

    if (seenNames.has(normalizedName)) {
      errors.push({
        lineNumber,
        messageFr: `Ligne ${lineNumber} : la table « ${rawTableName} » est définie plusieurs fois.`,
        messageEn: `Line ${lineNumber}: table "${rawTableName}" is defined multiple times.`,
      });
      return;
    }
    seenNames.add(normalizedName);

    const colTokens = splitTopLevelCommas(rawCols);
    if (colTokens.length === 0) {
      errors.push({
        lineNumber,
        messageFr: `Ligne ${lineNumber} : la table « ${rawTableName} » doit contenir au moins une colonne.`,
        messageEn: `Line ${lineNumber}: table "${rawTableName}" must contain at least one column.`,
      });
      return;
    }

    const columns: ParsedRelationalColumn[] = [];
    for (const token of colTokens) {
      const col = parseColumnToken(token);
      if (!col) {
        errors.push({
          lineNumber,
          messageFr: `Ligne ${lineNumber} : colonne invalide « ${token} ».`,
          messageEn: `Line ${lineNumber}: invalid column "${token}".`,
        });
        return;
      }
      columns.push(col);
    }

    // Default PK inference when no explicit `*` / `PK` marker was provided:
    // - If 2+ leading columns are `#fk` (or all columns are `#fk`), treat leading `#fk` columns as composite PK (N-N join table)
    // - Otherwise, treat the first column as the primary key
    const hasExplicitPk = columns.some((c) => c.isPrimaryKey);
    if (!hasExplicitPk) {
      const leadingFks: ParsedRelationalColumn[] = [];
      for (const col of columns) {
        if (col.isForeignKey) leadingFks.push(col);
        else break;
      }
      if (leadingFks.length >= 2) {
        for (const fk of leadingFks) fk.isPrimaryKey = true;
      } else {
        columns[0].isPrimaryKey = true;
      }
    }

    tables.push({
      lineNumber,
      name: rawTableName,
      normalizedName,
      columns,
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, tables };
}

function singularize(word: string): string {
  if (word.length > 3 && word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.length > 2 && word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

function resolveFkTargetTable(
  col: ParsedRelationalColumn,
  tables: ParsedRelationalTable[],
): ParsedRelationalTable | null {
  if (col.explicitTargetTable) {
    const normExplicit = normalizeIdentifier(col.explicitTargetTable, true);
    const exact = tables.find(
      (t) =>
        t.normalizedName === normExplicit ||
        singularize(t.normalizedName) === singularize(normExplicit),
    );
    if (exact) return exact;
  }

  // 1. Exact match against another table's primary key column name (e.g. #id_client -> clients(id_client))
  const byPk = tables.find((t) =>
    t.columns.some(
      (c) => c.isPrimaryKey && !c.isForeignKey && c.normalizedName === col.normalizedName,
    ),
  );
  if (byPk) return byPk;

  // 2. Strip id_ prefix or _id suffix and match table name (singular or plural)
  const stripped = col.normalizedName
    .replace(/^id_/, "")
    .replace(/_id$/, "");
  const strippedSingular = singularize(stripped);

  const byExactName = tables.find(
    (t) =>
      t.normalizedName === stripped ||
      t.normalizedName === strippedSingular ||
      singularize(t.normalizedName) === strippedSingular,
  );
  if (byExactName) return byExactName;

  // 3. Partial prefix/suffix match for role-prefixed FKs (e.g. categorie_parente_id -> categorie)
  const byContained = tables.find((t) => {
    const tSing = singularize(t.normalizedName);
    return (
      tSing.length >= 3 &&
      (stripped.startsWith(`${tSing}_`) || stripped.endsWith(`_${tSing}`))
    );
  });
  return byContained ?? null;
}

function makeStableId(prefix: string, seed: string): string {
  const clean = normalizeIdentifier(seed, true) || "item";
  return `${prefix}_${clean}_${Math.random().toString(36).slice(2, 6)}`;
}

export type ApplyMldTextResult =
  | { ok: true; mcd: McdModel; tableCount: number; associationCount: number }
  | { ok: false; errors: MldTextParseError[] };

/**
 * Converts relational MLD text into a complete synchronized MCD model,
 * preserving existing entity positions, colors, and attribute details when names match.
 */
export function applyMldTextToMcd(
  text: string,
  currentMcd: McdModel,
): ApplyMldTextResult {
  const parsed = parseMldRelationalText(text);
  if (!parsed.ok) return parsed;

  const { tables } = parsed;
  const errors: MldTextParseError[] = [];

  // Index existing entities & attributes by normalized name to preserve styling/positions/types
  const existingEntityByNorm = new Map<string, McdEntity>();
  for (const ent of currentMcd.entities) {
    existingEntityByNorm.set(normalizeIdentifier(ent.name, true), ent);
  }
  const existingAssocByNorm = new Map<string, McdAssociation>();
  for (const assoc of currentMcd.associations) {
    existingAssocByNorm.set(normalizeIdentifier(assoc.name, true), assoc);
  }

  // Classify join tables (pure N-N associative tables: >= 2 FK columns forming the entire PK)
  const joinTableNorms = new Set<string>();
  const resolvedFksByTable = new Map<
    string,
    Array<{ col: ParsedRelationalColumn; target: ParsedRelationalTable }>
  >();

  for (const table of tables) {
    const resolvedFks: Array<{
      col: ParsedRelationalColumn;
      target: ParsedRelationalTable;
    }> = [];
    for (const col of table.columns) {
      if (!col.isForeignKey) continue;
      const target = resolveFkTargetTable(col, tables);
      if (!target) {
        errors.push({
          lineNumber: table.lineNumber,
          messageFr: `Ligne ${table.lineNumber} : la clé étrangère « #${col.name} » ne correspond à aucune table définie.`,
          messageEn: `Line ${table.lineNumber}: foreign key "#${col.name}" does not match any defined table.`,
          messageUk: `Рядок ${table.lineNumber}: зовнішній ключ «#${col.name}» не відповідає жодній визначеній таблиці.`,
        });
        continue;
      }
      resolvedFks.push({ col, target });
    }
    resolvedFksByTable.set(table.normalizedName, resolvedFks);

    const pkCols = table.columns.filter((c) => c.isPrimaryKey);
    const fkPkCols = pkCols.filter((c) => c.isForeignKey);
    if (pkCols.length >= 2 && fkPkCols.length === pkCols.length && resolvedFks.length >= 2) {
      joinTableNorms.add(table.normalizedName);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const entities: McdEntity[] = [];
  const entityIdByTableNorm = new Map<string, string>();
  let hasAnyNewEntity = false;

  // 1. Build entities for non-join tables
  for (const table of tables) {
    if (joinTableNorms.has(table.normalizedName)) continue;

    const existing = existingEntityByNorm.get(table.normalizedName);
    const entityId = existing?.id ?? makeStableId("ent", table.normalizedName);
    entityIdByTableNorm.set(table.normalizedName, entityId);
    if (!existing) hasAnyNewEntity = true;

    const existingAttrByNorm = new Map<string, McdAttribute>();
    if (existing) {
      for (const a of existing.attributes) {
        existingAttrByNorm.set(normalizeIdentifier(a.name, true), a);
      }
    }

    const ownColumns = table.columns.filter((c) => !c.isForeignKey);
    const pkCount = ownColumns.filter((c) => c.isPrimaryKey).length;

    const attributes: McdAttribute[] = ownColumns.map((col) => {
      const prev = existingAttrByNorm.get(col.normalizedName);
      const inferred = inferAttributeType(col.name, col.isPrimaryKey);
      const attrType = col.type ?? prev?.type ?? inferred.type;
      return {
        id: prev?.id ?? makeStableId("attr", col.normalizedName),
        name: col.name,
        type: attrType,
        length: col.length ?? prev?.length ?? inferred.length,
        scale: col.scale ?? prev?.scale ?? inferred.scale,
        isPrimaryKey: col.isPrimaryKey,
        isAutoIncrement:
          col.isPrimaryKey &&
          pkCount === 1 &&
          (attrType === "INT" || attrType === "BIGINT" || attrType === "SMALLINT")
            ? (prev?.isAutoIncrement ?? true)
            : false,
        isNullable: col.isPrimaryKey
          ? false
          : (col.isNullable ?? prev?.isNullable ?? false),
        isUnique: col.isUnique ?? prev?.isUnique ?? false,
        defaultValue: prev?.defaultValue,
        comment: prev?.comment,
      };
    });

    entities.push({
      id: entityId,
      name: table.name,
      position: existing?.position ?? { x: 80, y: 80 },
      attributes,
      color: existing?.color,
      comment: existing?.comment,
      groupId: existing?.groupId,
    });
  }

  const associations: McdAssociation[] = [];

  // 2. Convert pure join tables into N-N / n-ary associations carrying non-FK attributes
  for (const table of tables) {
    if (!joinTableNorms.has(table.normalizedName)) continue;
    const fks = resolvedFksByTable.get(table.normalizedName) ?? [];
    const existing = existingAssocByNorm.get(table.normalizedName);
    const assocId = existing?.id ?? makeStableId("assoc", table.normalizedName);

    const ownAttrs = table.columns
      .filter((c) => !c.isForeignKey)
      .map<McdAttribute>((col) => {
        const inferred = inferAttributeType(col.name, false);
        return {
          id: makeStableId("attr", col.normalizedName),
          name: col.name,
          type: col.type ?? inferred.type,
          length: col.length ?? inferred.length,
          scale: col.scale ?? inferred.scale,
          isPrimaryKey: false,
          isNullable: col.isNullable ?? false,
          isUnique: col.isUnique ?? false,
        };
      });

    const links = fks
      .map((fk) => {
        const targetEntityId = entityIdByTableNorm.get(fk.target.normalizedName);
        if (!targetEntityId) return null;
        return {
          id: makeStableId("lnk", `${table.normalizedName}_${fk.col.normalizedName}`),
          entityId: targetEntityId,
          cardinality: { min: "0", max: "n" },
          fkColumnName: fk.col.name,
        };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);

    if (links.length >= 2) {
      associations.push({
        id: assocId,
        name: table.name,
        position: existing?.position ?? { x: 240, y: 180 },
        manualPosition: existing?.manualPosition ?? false,
        links,
        attributes: ownAttrs,
        comment: existing?.comment,
      });
    }
  }

  // 3. Convert #fk columns on regular tables into binary 1-N (or relative-ID) associations
  for (const table of tables) {
    if (joinTableNorms.has(table.normalizedName)) continue;
    const childEntityId = entityIdByTableNorm.get(table.normalizedName);
    if (!childEntityId) continue;

    const fks = resolvedFksByTable.get(table.normalizedName) ?? [];
    for (const { col, target } of fks) {
      const parentEntityId = entityIdByTableNorm.get(target.normalizedName);
      if (!parentEntityId) continue;

      const isReflexive = parentEntityId === childEntityId;
      const isRelativeIdentifier = col.isPrimaryKey && !isReflexive;

      // Try to reuse an existing association linking these two entities
      const existingMatch = currentMcd.associations.find(
        (a) =>
          a.links.length === 2 &&
          a.links.some((l) => l.entityId === parentEntityId) &&
          a.links.some((l) => l.entityId === childEntityId) &&
          !associations.some((added) => added.id === a.id),
      );

      const defaultName = isReflexive
        ? `parent_${table.name}`
        : `${target.name}_${table.name}`;
      const assocName = existingMatch?.name ?? defaultName;

      associations.push({
        id: existingMatch?.id ?? makeStableId("assoc", assocName),
        name: assocName,
        position: existingMatch?.position ?? { x: 220, y: 160 },
        manualPosition: existingMatch?.manualPosition ?? false,
        attributes: [],
        links: [
          {
            id: makeStableId("lnk", `${assocName}_parent`),
            entityId: parentEntityId,
            cardinality: { min: "0", max: "n" },
            ...(isReflexive ? { role: col.name.replace(/^id_|_id$/g, "") || "parent" } : {}),
          },
          {
            id: makeStableId("lnk", `${assocName}_child`),
            entityId: childEntityId,
            cardinality: {
              min: col.isNullable || isReflexive ? "0" : "1",
              max: "1",
            },
            fkColumnName: col.name,
            ...(isRelativeIdentifier ? { isRelativeIdentifier: true } : {}),
          },
        ],
      });
    }
  }

  // Keep inheritances & constraints whose referenced IDs still exist
  const entityIds = new Set(entities.map((e) => e.id));
  const assocIds = new Set(associations.map((a) => a.id));

  const draftMcd: McdModel = {
    entities,
    associations,
    inheritances: currentMcd.inheritances
      .filter((inh) => entityIds.has(inh.parentEntityId))
      .map((inh) => ({
        ...inh,
        childEntityIds: inh.childEntityIds.filter((c) => entityIds.has(c)),
      }))
      .filter((inh) => inh.childEntityIds.length > 0),
    groups: currentMcd.groups,
    constraints: (currentMcd.constraints ?? [])
      .map((c) => ({
        ...c,
        associationIds: c.associationIds.filter((aid) => assocIds.has(aid)),
      }))
      .filter((c) => c.associationIds.length >= 2),
  };

  // Run clean auto-layout whenever brand-new entities were created from text
  const finalMcd = hasAnyNewEntity ? computeMcdAutoLayout(draftMcd) : draftMcd;

  return {
    ok: true,
    mcd: finalMcd,
    tableCount: tables.length,
    associationCount: finalMcd.associations.length,
  };
}
