import type { MldColumn, MldModel, MldTable } from "./types";

function mapJmeriseType(col: MldColumn): string {
  switch (col.type) {
    case "INT":
      return "Int";
    case "BIGINT":
      return "BigInt";
    case "SMALLINT":
      return "SmallInt";
    case "DECIMAL":
      return `Decimal (${col.length ?? 10},${col.scale ?? 2})`;
    case "FLOAT":
      return "Float";
    case "BOOLEAN":
      return "Bool";
    case "VARCHAR":
      return `Varchar (${col.length ?? 255})`;
    case "CHAR":
      return `Char (${col.length ?? 10})`;
    case "TEXT":
      return "Text";
    case "DATE":
      return "Date";
    case "TIME":
      return "Time";
    case "DATETIME":
      return "Datetime";
    case "TIMESTAMP":
      return "TimeStamp";
    case "UUID":
      return "Varchar (36)";
    case "JSON":
      return "Text";
    case "BLOB":
      return "Blob";
  }
}

/**
 * Topologically orders MLD tables so every referenced parent table is declared
 * before dependent child tables (required by JMerise's MySQL script importer).
 */
function sortTablesForJmerise(tables: MldTable[]): MldTable[] {
  const byId = new Map(tables.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: MldTable[] = [];

  function visit(table: MldTable) {
    if (visited.has(table.id) || visiting.has(table.id)) return;
    visiting.add(table.id);
    for (const fk of table.foreignKeys) {
      if (fk.targetTableId === table.id) continue;
      const parent = byId.get(fk.targetTableId);
      if (parent) visit(parent);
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

/**
 * Generates a clean, JMerise-compatible MySQL InnoDB script tailored for
 * JMerise's official importer ("Modélisation -> MCD à partir d'un script MySQL"):
 * - Parent tables always ordered before child tables
 * - Inline PRIMARY KEY and FOREIGN KEY constraints inside CREATE TABLE
 * - Pure JMerise type names and ENGINE=InnoDB
 * - Omits ALTER TABLE, CHECK, CREATE INDEX, and CHARSET clauses that break JMerise's parser
 */
export function generateJmeriseSql(mld: MldModel): string {
  const sortedTables = sortTablesForJmerise(mld.tables);
  const blocks: string[] = [
    "#------------------------------------------------------------",
    "#        Script MySQL compatible JMerise (généré par Modelya)",
    "#        Dans JMerise : Modélisation -> MCD à partir d'un script MySQL",
    "#------------------------------------------------------------",
    "",
  ];

  for (const table of sortedTables) {
    blocks.push(
      "#------------------------------------------------------------",
    );
    blocks.push(`# Table: ${table.name}`);
    blocks.push(
      "#------------------------------------------------------------",
    );
    blocks.push("");
    blocks.push(`CREATE TABLE ${table.name}(`);

    const lines: string[] = [];

    for (const col of table.columns) {
      const parts: string[] = [col.name, mapJmeriseType(col)];
      if (col.isAutoIncrement && !col.isForeignKey) {
        parts.push("Auto_increment");
      }
      if (!col.isNullable) {
        parts.push("NOT NULL");
      }
      lines.push(`        ${parts.join(" ")}`);
    }

    if (table.primaryKey.length > 0) {
      lines.push(
        `        ,CONSTRAINT ${table.name}_PK PRIMARY KEY (${table.primaryKey.join(",")})`,
      );
    }

    const usedFkNames = new Set<string>();
    table.foreignKeys.forEach((fk, idx) => {
      let fkName = `${table.name}_${fk.targetTableName}${idx > 0 ? idx : ""}_FK`;
      while (usedFkNames.has(fkName)) {
        fkName = `${fkName}_1`;
      }
      usedFkNames.add(fkName);

      lines.push(
        `        ,CONSTRAINT ${fkName} FOREIGN KEY (${fk.columns.join(",")}) REFERENCES ${fk.targetTableName}(${fk.targetColumns.join(",")})`,
      );
    });

    // Separate column definitions cleanly with trailing commas on columns only
    const colCount = table.columns.length;
    const formatted = lines.map((line, i) => {
      if (i < colCount - 1) return `${line} ,`;
      return line;
    });

    blocks.push(formatted.join("\n"));
    blocks.push(")ENGINE=InnoDB;");
    blocks.push("");
  }

  return blocks.join("\n");
}
