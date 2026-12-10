import type {
  MldColumn,
  MldModel,
  MldTable,
  SqlDialect,
} from "./types";

export interface SqlGenerateOptions {
  projectName?: string;
  includeComments?: boolean;
  quoteAllIdentifiers?: boolean;
}

const RESERVED_KEYWORDS = new Set([
  "all",
  "alter",
  "and",
  "as",
  "asc",
  "between",
  "by",
  "case",
  "check",
  "column",
  "constraint",
  "create",
  "current_date",
  "current_time",
  "current_timestamp",
  "default",
  "delete",
  "desc",
  "distinct",
  "drop",
  "else",
  "end",
  "exists",
  "false",
  "foreign",
  "from",
  "full",
  "group",
  "having",
  "in",
  "index",
  "inner",
  "insert",
  "into",
  "is",
  "join",
  "key",
  "left",
  "like",
  "limit",
  "not",
  "null",
  "on",
  "or",
  "order",
  "outer",
  "primary",
  "references",
  "right",
  "select",
  "set",
  "table",
  "then",
  "to",
  "true",
  "union",
  "unique",
  "update",
  "user",
  "using",
  "values",
  "when",
  "where",
]);

function quoteIdentifier(
  name: string,
  dialect: SqlDialect,
  forceQuote = false,
): string {
  const needsQuote =
    forceQuote ||
    RESERVED_KEYWORDS.has(name.toLowerCase()) ||
    !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name);

  if (!needsQuote) {
    return name;
  }

  if (dialect === "mysql") {
    return `\`${name.replace(/`/g, "``")}\``;
  }
  return `"${name.replace(/"/g, '""')}"`;
}

function mapColumnType(col: MldColumn, dialect: SqlDialect): string {
  const len = col.length;
  const scale = col.scale;

  if (dialect === "postgresql") {
    switch (col.type) {
      case "INT":
        return "INTEGER";
      case "BIGINT":
        return "BIGINT";
      case "SMALLINT":
        return "SMALLINT";
      case "DECIMAL":
        return `NUMERIC(${len ?? 10}, ${scale ?? 2})`;
      case "FLOAT":
        return "DOUBLE PRECISION";
      case "BOOLEAN":
        return "BOOLEAN";
      case "VARCHAR":
        return `VARCHAR(${len ?? 255})`;
      case "CHAR":
        return `CHAR(${len ?? 1})`;
      case "TEXT":
        return "TEXT";
      case "DATE":
        return "DATE";
      case "TIME":
        return "TIME";
      case "DATETIME":
      case "TIMESTAMP":
        return "TIMESTAMP";
      case "UUID":
        return "UUID";
      case "JSON":
        return "JSONB";
      case "BLOB":
        return "BYTEA";
    }
  }

  if (dialect === "mysql") {
    switch (col.type) {
      case "INT":
        return "INT";
      case "BIGINT":
        return "BIGINT";
      case "SMALLINT":
        return "SMALLINT";
      case "DECIMAL":
        return `DECIMAL(${len ?? 10}, ${scale ?? 2})`;
      case "FLOAT":
        return "DOUBLE";
      case "BOOLEAN":
        return "TINYINT(1)";
      case "VARCHAR":
        return `VARCHAR(${len ?? 255})`;
      case "CHAR":
        return `CHAR(${len ?? 1})`;
      case "TEXT":
        return "TEXT";
      case "DATE":
        return "DATE";
      case "TIME":
        return "TIME";
      case "DATETIME":
        return "DATETIME";
      case "TIMESTAMP":
        return "TIMESTAMP";
      case "UUID":
        return "CHAR(36)";
      case "JSON":
        return "JSON";
      case "BLOB":
        return "LONGBLOB";
    }
  }

  // SQLite
  switch (col.type) {
    case "INT":
    case "BIGINT":
    case "SMALLINT":
    case "BOOLEAN":
      return "INTEGER";
    case "DECIMAL":
    case "FLOAT":
      return "REAL";
    case "BLOB":
      return "BLOB";
    case "VARCHAR":
    case "CHAR":
    case "TEXT":
    case "DATE":
    case "TIME":
    case "DATETIME":
    case "TIMESTAMP":
    case "UUID":
    case "JSON":
      return "TEXT";
  }
}

function formatDefaultValue(
  raw: string,
  col: MldColumn,
  dialect: SqlDialect,
): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const upper = trimmed.toUpperCase();
  if (
    upper === "NULL" ||
    upper === "CURRENT_TIMESTAMP" ||
    upper === "CURRENT_DATE" ||
    upper === "NOW()" ||
    upper === "TRUE" ||
    upper === "FALSE"
  ) {
    if (dialect === "sqlite" && (upper === "TRUE" || upper === "FALSE")) {
      return upper === "TRUE" ? "1" : "0";
    }
    if (dialect === "sqlite" && upper === "NOW()") {
      return "CURRENT_TIMESTAMP";
    }
    return trimmed;
  }

  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    /^-?\d+(\.\d+)?$/.test(trimmed)
  ) {
    return trimmed;
  }

  if (
    col.type === "INT" ||
    col.type === "BIGINT" ||
    col.type === "SMALLINT" ||
    col.type === "DECIMAL" ||
    col.type === "FLOAT" ||
    col.type === "BOOLEAN"
  ) {
    return trimmed;
  }

  return `'${trimmed.replace(/'/g, "''")}'`;
}

function isSqliteInlineAutoincrementPk(
  table: MldTable,
  col: MldColumn,
  dialect: SqlDialect,
): boolean {
  return (
    dialect === "sqlite" &&
    table.primaryKey.length === 1 &&
    table.primaryKey[0] === col.name &&
    Boolean(col.isAutoIncrement) &&
    (col.type === "INT" || col.type === "BIGINT" || col.type === "SMALLINT")
  );
}

function orderTablesByDependency(tables: MldTable[]): MldTable[] {
  const tableById = new Map(tables.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: MldTable[] = [];

  function visit(table: MldTable) {
    if (visited.has(table.id) || visiting.has(table.id)) {
      return;
    }
    visiting.add(table.id);
    for (const fk of table.foreignKeys) {
      if (fk.targetTableId === table.id) continue;
      const dep = tableById.get(fk.targetTableId);
      if (dep) {
        visit(dep);
      }
    }
    visiting.delete(table.id);
    visited.add(table.id);
    ordered.push(table);
  }

  for (const table of tables) {
    visit(table);
  }

  return ordered;
}

const DIALECT_LABELS: Record<SqlDialect, string> = {
  postgresql: "PostgreSQL",
  mysql: "MySQL 8+ (InnoDB)",
  sqlite: "SQLite 3",
};

/**
 * Generates clean, executable SQL DDL for PostgreSQL, MySQL, or SQLite from an MLD model.
 */
export function generateSql(
  mld: MldModel,
  dialect: SqlDialect,
  options: SqlGenerateOptions = {},
): string {
  const {
    projectName,
    includeComments = true,
    quoteAllIdentifiers = false,
  } = options;

  const q = (id: string) => quoteIdentifier(id, dialect, quoteAllIdentifiers);
  const lines: string[] = [];

  if (includeComments) {
    lines.push("-- ============================================================");
    lines.push(
      `-- Modelya — Script SQL (${DIALECT_LABELS[dialect]})${projectName ? ` : ${projectName}` : ""}`,
    );
    lines.push("-- ============================================================");
    lines.push("");
  }

  if (mld.tables.length === 0) {
    lines.push("-- Aucune table à générer : ajoutez des entités dans le MCD.");
    return `${lines.join("\n")}\n`;
  }

  if (dialect === "sqlite") {
    lines.push("PRAGMA foreign_keys = ON;");
    lines.push("");
  }

  const orderedTables = orderTablesByDependency(mld.tables);
  const deferredForeignKeys: string[] = [];
  const indexStatements: string[] = [];

  for (const table of orderedTables) {
    if (includeComments && table.comment) {
      lines.push(`-- ${table.comment}`);
    }

    const bodyLines: string[] = [];
    let hasInlineSqlitePk = false;

    for (const col of table.columns) {
      const parts: string[] = [q(col.name), mapColumnType(col, dialect)];

      if (isSqliteInlineAutoincrementPk(table, col, dialect)) {
        parts.push("PRIMARY KEY AUTOINCREMENT");
        hasInlineSqlitePk = true;
      } else {
        if (
          col.isAutoIncrement &&
          (col.type === "INT" ||
            col.type === "BIGINT" ||
            col.type === "SMALLINT")
        ) {
          if (dialect === "postgresql") {
            parts.push("GENERATED BY DEFAULT AS IDENTITY");
          } else if (dialect === "mysql") {
            parts.push("AUTO_INCREMENT");
          }
        }

        if (!col.isNullable) {
          parts.push("NOT NULL");
        }

        if (col.isUnique && !col.isPrimaryKey) {
          parts.push("UNIQUE");
        }
      }

      if (col.defaultValue !== undefined && col.defaultValue.trim() !== "") {
        parts.push(`DEFAULT ${formatDefaultValue(col.defaultValue, col, dialect)}`);
      }

      bodyLines.push(`  ${parts.join(" ")}`);
    }

    if (table.primaryKey.length > 0 && !hasInlineSqlitePk) {
      const pkCols = table.primaryKey.map(q).join(", ");
      const pkConstraint = q(`pk_${table.name}`);
      if (dialect === "sqlite") {
        bodyLines.push(`  PRIMARY KEY (${pkCols})`);
      } else {
        bodyLines.push(`  CONSTRAINT ${pkConstraint} PRIMARY KEY (${pkCols})`);
      }
    }

    for (const check of table.checkConstraints ?? []) {
      bodyLines.push(
        `  CONSTRAINT ${q(check.name)} CHECK (${check.expression})`,
      );
    }

    if (dialect === "sqlite") {
      for (const fk of table.foreignKeys) {
        const srcCols = fk.columns.map(q).join(", ");
        const refCols = fk.targetColumns.map(q).join(", ");
        bodyLines.push(
          `  CONSTRAINT ${q(fk.name)} FOREIGN KEY (${srcCols}) REFERENCES ${q(fk.targetTableName)} (${refCols}) ON DELETE ${fk.onDelete} ON UPDATE ${fk.onUpdate}`,
        );
      }
    } else {
      for (const fk of table.foreignKeys) {
        const srcCols = fk.columns.map(q).join(", ");
        const refCols = fk.targetColumns.map(q).join(", ");
        deferredForeignKeys.push(
          `ALTER TABLE ${q(table.name)} ADD CONSTRAINT ${q(fk.name)} FOREIGN KEY (${srcCols}) REFERENCES ${q(fk.targetTableName)} (${refCols}) ON DELETE ${fk.onDelete} ON UPDATE ${fk.onUpdate};`,
        );
      }
    }

    const closing =
      dialect === "mysql"
        ? ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;"
        : ");";

    lines.push(`CREATE TABLE ${q(table.name)} (`);
    lines.push(bodyLines.join(",\n"));
    lines.push(closing);
    lines.push("");

    for (const idx of table.indexes) {
      const uniqueSql = idx.isUnique ? "UNIQUE " : "";
      const idxCols = idx.columns.map(q).join(", ");
      indexStatements.push(
        `CREATE ${uniqueSql}INDEX ${q(idx.name)} ON ${q(table.name)} (${idxCols});`,
      );
    }
  }

  if (deferredForeignKeys.length > 0) {
    if (includeComments) {
      lines.push("-- Clés étrangères");
    }
    lines.push(...deferredForeignKeys);
    lines.push("");
  }

  if (indexStatements.length > 0) {
    if (includeComments) {
      lines.push("-- Index");
    }
    lines.push(...indexStatements);
    lines.push("");
  }

  if (includeComments && mld.constraintNotes && mld.constraintNotes.length > 0) {
    lines.push("-- Contraintes logiques inter-tables (à appliquer via triggers)");
    for (const note of mld.constraintNotes) {
      lines.push(`-- ${note}`);
    }
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}
