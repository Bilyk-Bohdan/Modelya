export const MODELYA_SCHEMA_VERSION = 1 as const;

export type WorkspaceView = "mcd" | "mld" | "sql";

export type SqlDialect = "postgresql" | "mysql" | "sqlite";

export type AttributeDataType =
  | "INT"
  | "BIGINT"
  | "SMALLINT"
  | "DECIMAL"
  | "FLOAT"
  | "BOOLEAN"
  | "VARCHAR"
  | "CHAR"
  | "TEXT"
  | "DATE"
  | "TIME"
  | "DATETIME"
  | "TIMESTAMP"
  | "UUID"
  | "JSON"
  | "BLOB";

export const ATTRIBUTE_DATA_TYPES: readonly AttributeDataType[] = [
  "INT",
  "BIGINT",
  "SMALLINT",
  "DECIMAL",
  "FLOAT",
  "BOOLEAN",
  "VARCHAR",
  "CHAR",
  "TEXT",
  "DATE",
  "TIME",
  "DATETIME",
  "TIMESTAMP",
  "UUID",
  "JSON",
  "BLOB",
] as const;

export interface Position {
  x: number;
  y: number;
}

export interface McdAttribute {
  id: string;
  name: string;
  type: AttributeDataType;
  length?: number;
  scale?: number;
  isPrimaryKey: boolean;
  isAutoIncrement?: boolean;
  isNullable: boolean;
  isUnique?: boolean;
  defaultValue?: string;
  comment?: string;
}

export interface McdEntity {
  id: string;
  name: string;
  position: Position;
  attributes: McdAttribute[];
  comment?: string;
  groupId?: string;
  color?: string;
}

export interface Cardinality {
  /** Minimum cardinality: "0" or "1" (or custom non-negative integer string) */
  min: string;
  /** Maximum cardinality: "1", "n" (or custom positive integer string) */
  max: string;
}

export interface McdAssociationLink {
  id: string;
  entityId: string;
  cardinality: Cardinality;
  /** Optional role name (especially useful for reflexive or multi-link associations) */
  role?: string;
  /** Marks a weak entity / relative identifier (identifiant relatif, e.g. (1,1) underlined) */
  isRelativeIdentifier?: boolean;
  /** Optional explicit FK column name preserved from textual MLD editing */
  fkColumnName?: string;
}

export interface McdAssociation {
  id: string;
  name: string;
  position: Position;
  /** When true, the user manually dragged this association and it stays pinned until auto-layout or reset */
  manualPosition?: boolean;
  links: McdAssociationLink[];
  attributes: McdAttribute[];
  comment?: string;
  groupId?: string;
  /** Optional override to pick which entity receives the FK in a 1-to-1 association */
  preferredFkTargetEntityId?: string;
}

/**
 * Merise inheritance constraints:
 * - "none": unconstrained specialization
 * - "X": exclusion (disjoint subtypes)
 * - "T": totality (abstract supertype — every parent instance belongs to at least one subtype)
 * - "XT": partition (disjoint + total)
 */
export type InheritanceConstraint = "none" | "X" | "T" | "XT";

/**
 * Relational mapping strategies for inheritance:
 * - "joined": one table per class (child PK is also FK to parent)
 * - "single_table": single parent table with discriminator column + nullable subtype columns
 * - "table_per_class": parent attributes duplicated into each concrete child table
 */
export type InheritanceStrategy =
  | "joined"
  | "single_table"
  | "table_per_class";

export interface McdInheritance {
  id: string;
  parentEntityId: string;
  childEntityIds: string[];
  constraint: InheritanceConstraint;
  strategy?: InheritanceStrategy;
  discriminatorColumn?: string;
  position: Position;
}

/**
 * Inter-association logical constraints (Merise + Informatics):
 * - "XOR": exclusive OR — exactly one of the linked associations must hold
 * - "OR": inclusive OR (Totality) — at least one linked association must hold
 * - "AND": simultaneity — all linked associations must hold together (all or none)
 * - "EXCLUSION": at most one linked association may hold (NAND / mutual exclusion)
 * - "INCLUSION": implication (source => target) — participating in source implies participating in target
 */
export type LogicalConstraintOperator =
  | "XOR"
  | "OR"
  | "AND"
  | "EXCLUSION"
  | "INCLUSION";

export interface McdConstraint {
  id: string;
  operator: LogicalConstraintOperator;
  associationIds: string[];
  /** Used when operator === "INCLUSION" to designate the source (implying) association */
  sourceAssociationId?: string;
  position: Position;
  comment?: string;
}

export interface McdGroup {
  id: string;
  name: string;
  position: Position;
  width: number;
  height: number;
  color?: string;
  comment?: string;
}

export interface McdModel {
  entities: McdEntity[];
  associations: McdAssociation[];
  inheritances: McdInheritance[];
  groups: McdGroup[];
  constraints?: McdConstraint[];
}

export type ReferentialAction =
  | "NO ACTION"
  | "RESTRICT"
  | "CASCADE"
  | "SET NULL"
  | "SET DEFAULT";

export type FkNamingConvention =
  | "entity_id"
  | "id_entity"
  | "role_or_entity_id";

export interface MldIndexSpec {
  name: string;
  columns: string[];
  isUnique: boolean;
}

export interface MldTableOverride {
  tableName?: string;
  position?: Position;
  indexes?: MldIndexSpec[];
}

export interface MldRelationOverride {
  fkColumnName?: string;
  onDelete?: ReferentialAction;
  onUpdate?: ReferentialAction;
}

export interface MldOptions {
  defaultInheritanceStrategy: InheritanceStrategy;
  fkNamingConvention: FkNamingConvention;
  defaultOnDelete: ReferentialAction;
  defaultOnUpdate: ReferentialAction;
  autoIndexForeignKeys: boolean;
  snakeCaseIdentifiers: boolean;
  tableOverrides: Record<string, MldTableOverride>;
  relationOverrides: Record<string, MldRelationOverride>;
}

export interface ModelyaProject {
  schemaVersion: typeof MODELYA_SCHEMA_VERSION;
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  mcd: McdModel;
  mldOptions: MldOptions;
}

/* ============================================================================
   MLD (Modèle Logique de Données) — Sortie du moteur de transformation
   ============================================================================ */

export interface MldColumnReference {
  tableId: string;
  tableName: string;
  columnName: string;
  constraintName: string;
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
}

export interface MldColumn {
  id: string;
  name: string;
  sourceAttributeId?: string;
  type: AttributeDataType;
  length?: number;
  scale?: number;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isAutoIncrement?: boolean;
  isNullable: boolean;
  isUnique?: boolean;
  defaultValue?: string;
  comment?: string;
  references?: MldColumnReference;
}

export interface MldForeignKey {
  name: string;
  columns: string[];
  targetTableId: string;
  targetTableName: string;
  targetColumns: string[];
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
}

export interface MldCheckConstraint {
  name: string;
  expression: string;
  comment?: string;
}

export interface MldTable {
  id: string;
  sourceKind: "entity" | "association";
  sourceId: string;
  name: string;
  position: Position;
  columns: MldColumn[];
  primaryKey: string[];
  foreignKeys: MldForeignKey[];
  indexes: MldIndexSpec[];
  checkConstraints?: MldCheckConstraint[];
  comment?: string;
}

export interface MldModel {
  tables: MldTable[];
  /** Logical constraints that span multiple tables (e.g. N-N) and should be enforced via triggers */
  constraintNotes?: string[];
}

/* ============================================================================
   Validation Merise en direct
   ============================================================================ */

export type DiagnosticSeverity = "error" | "warning";

export type DiagnosticTargetKind =
  | "project"
  | "entity"
  | "association"
  | "inheritance"
  | "constraint";

export interface ValidationDiagnostic {
  id: string;
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  targetKind: DiagnosticTargetKind;
  targetId?: string;
}
