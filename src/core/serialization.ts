import {
  MODELYA_SCHEMA_VERSION,
  type McdModel,
  type MldOptions,
  type ModelyaProject,
} from "./types";

export function createDefaultMldOptions(): MldOptions {
  return {
    defaultInheritanceStrategy: "joined",
    fkNamingConvention: "role_or_entity_id",
    defaultOnDelete: "RESTRICT",
    defaultOnUpdate: "CASCADE",
    autoIndexForeignKeys: true,
    snakeCaseIdentifiers: true,
    tableOverrides: {},
    relationOverrides: {},
  };
}

export function createEmptyMcd(): McdModel {
  return {
    entities: [],
    associations: [],
    inheritances: [],
    groups: [],
    constraints: [],
  };
}

export function createEmptyProject(name = "Nouveau projet"): ModelyaProject {
  const now = new Date().toISOString();
  return {
    schemaVersion: MODELYA_SCHEMA_VERSION,
    id: `proj_${Date.now().toString(36)}`,
    name,
    createdAt: now,
    updatedAt: now,
    mcd: createEmptyMcd(),
    mldOptions: createDefaultMldOptions(),
  };
}

export function serializeProject(project: ModelyaProject): string {
  return `${JSON.stringify(project, null, 2)}\n`;
}

export type DeserializeProjectResult =
  | { ok: true; project: ModelyaProject }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function deserializeProject(raw: string): DeserializeProjectResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      error: "Le fichier .modelya ne contient pas un JSON valide.",
    };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      error: "Structure racine invalide : un objet JSON est attendu.",
    };
  }

  if (parsed.schemaVersion !== MODELYA_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Version de schéma non prise en charge (${String(parsed.schemaVersion)}). Version attendue : ${MODELYA_SCHEMA_VERSION}.`,
    };
  }

  if (typeof parsed.id !== "string" || parsed.id.trim().length === 0) {
    return { ok: false, error: "Identifiant de projet manquant ou invalide." };
  }

  if (typeof parsed.name !== "string" || parsed.name.trim().length === 0) {
    return { ok: false, error: "Nom de projet manquant ou invalide." };
  }

  if (!isRecord(parsed.mcd)) {
    return { ok: false, error: "Section 'mcd' manquante ou invalide." };
  }

  const mcdRaw = parsed.mcd;
  if (
    !Array.isArray(mcdRaw.entities) ||
    !Array.isArray(mcdRaw.associations) ||
    (mcdRaw.inheritances !== undefined && !Array.isArray(mcdRaw.inheritances)) ||
    (mcdRaw.groups !== undefined && !Array.isArray(mcdRaw.groups)) ||
    (mcdRaw.constraints !== undefined && !Array.isArray(mcdRaw.constraints))
  ) {
    return {
      ok: false,
      error:
        "Les collections MCD (entities, associations, inheritances, groups, constraints) sont invalides.",
    };
  }

  const defaultOptions = createDefaultMldOptions();
  const rawOptions = isRecord(parsed.mldOptions) ? parsed.mldOptions : {};

  const now = new Date().toISOString();
  const project: ModelyaProject = {
    schemaVersion: MODELYA_SCHEMA_VERSION,
    id: parsed.id,
    name: parsed.name,
    description:
      typeof parsed.description === "string" ? parsed.description : undefined,
    createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : now,
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : now,
    mcd: {
      entities: mcdRaw.entities as McdModel["entities"],
      associations: mcdRaw.associations as McdModel["associations"],
      inheritances: (mcdRaw.inheritances ?? []) as McdModel["inheritances"],
      groups: (mcdRaw.groups ?? []) as McdModel["groups"],
      constraints: (mcdRaw.constraints ?? []) as NonNullable<
        McdModel["constraints"]
      >,
    },
    mldOptions: {
      ...defaultOptions,
      ...(rawOptions as Partial<MldOptions>),
      tableOverrides: isRecord(rawOptions.tableOverrides)
        ? (rawOptions.tableOverrides as MldOptions["tableOverrides"])
        : {},
      relationOverrides: isRecord(rawOptions.relationOverrides)
        ? (rawOptions.relationOverrides as MldOptions["relationOverrides"])
        : {},
    },
  };

  return { ok: true, project };
}
