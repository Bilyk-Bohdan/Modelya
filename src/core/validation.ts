import { isCardinalityMany, isCardinalityValid, normalizeIdentifier } from "./identifiers";
import type { McdModel, ValidationDiagnostic } from "./types";

function detectCycle(adjacency: Map<string, string[]>): string[] {
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const cyclicNodes = new Set<string>();

  function dfs(node: string): boolean {
    if (visiting.has(node)) {
      cyclicNodes.add(node);
      return true;
    }
    if (visited.has(node)) {
      return false;
    }
    visiting.add(node);
    const neighbors = adjacency.get(node) ?? [];
    for (const next of neighbors) {
      if (dfs(next)) {
        cyclicNodes.add(node);
      }
    }
    visiting.delete(node);
    visited.add(node);
    return cyclicNodes.has(node);
  }

  for (const node of adjacency.keys()) {
    dfs(node);
  }

  return Array.from(cyclicNodes);
}

/**
 * Validates a Merise MCD model and returns real-time errors and warnings.
 */
export function validateMcd(mcd: McdModel): ValidationDiagnostic[] {
  const diagnostics: ValidationDiagnostic[] = [];
  const entityMap = new Map(mcd.entities.map((entity) => [entity.id, entity]));

  const push = (diag: Omit<ValidationDiagnostic, "id">) => {
    diagnostics.push({
      id: `${diag.code}:${diag.targetId ?? "project"}:${diagnostics.length}`,
      ...diag,
    });
  };

  // Determine which entities are inheritance children (they inherit PK from parent)
  const inheritedChildIds = new Set<string>();
  const inheritanceGraph = new Map<string, string[]>();

  for (const inheritance of mcd.inheritances) {
    if (!entityMap.has(inheritance.parentEntityId)) {
      push({
        code: "INHERITANCE_UNKNOWN_PARENT",
        severity: "error",
        message: `L'héritage référence une entité parente introuvable (${inheritance.parentEntityId}).`,
        targetKind: "inheritance",
        targetId: inheritance.id,
      });
    }

    if (inheritance.childEntityIds.length === 0) {
      push({
        code: "INHERITANCE_NO_CHILDREN",
        severity: "warning",
        message: "Une relation d'héritage ne possède aucune entité fille.",
        targetKind: "inheritance",
        targetId: inheritance.id,
      });
    }

    for (const childId of inheritance.childEntityIds) {
      if (childId === inheritance.parentEntityId) {
        push({
          code: "INHERITANCE_SELF",
          severity: "error",
          message: "Une entité ne peut pas hériter d'elle-même.",
          targetKind: "inheritance",
          targetId: inheritance.id,
        });
        continue;
      }
      if (!entityMap.has(childId)) {
        push({
          code: "INHERITANCE_UNKNOWN_CHILD",
          severity: "error",
          message: `L'héritage référence une entité fille introuvable (${childId}).`,
          targetKind: "inheritance",
          targetId: inheritance.id,
        });
        continue;
      }
      inheritedChildIds.add(childId);
      const list = inheritanceGraph.get(inheritance.parentEntityId) ?? [];
      list.push(childId);
      inheritanceGraph.set(inheritance.parentEntityId, list);
    }
  }

  for (const cyclicId of detectCycle(inheritanceGraph)) {
    const entity = entityMap.get(cyclicId);
    push({
      code: "INHERITANCE_CYCLE",
      severity: "error",
      message: `Cycle d'héritage détecté impliquant l'entité « ${entity?.name ?? cyclicId} ».`,
      targetKind: "entity",
      targetId: cyclicId,
    });
  }

  // Validate entities & attributes
  const seenEntityNames = new Map<string, string>();

  for (const entity of mcd.entities) {
    const trimmed = entity.name.trim();
    if (!trimmed) {
      push({
        code: "EMPTY_ENTITY_NAME",
        severity: "error",
        message: "Une entité doit avoir un nom.",
        targetKind: "entity",
        targetId: entity.id,
      });
    } else {
      const normalized = normalizeIdentifier(trimmed, true);
      if (seenEntityNames.has(normalized)) {
        push({
          code: "DUPLICATE_ENTITY_NAME",
          severity: "error",
          message: `Nom d'entité en doublon : « ${trimmed} ».`,
          targetKind: "entity",
          targetId: entity.id,
        });
      } else {
        seenEntityNames.set(normalized, entity.id);
      }
    }

    const hasPk = entity.attributes.some((attr) => attr.isPrimaryKey);
    if (!hasPk && !inheritedChildIds.has(entity.id)) {
      push({
        code: "ENTITY_MISSING_PK",
        severity: "error",
        message: `L'entité « ${trimmed || entity.id} » ne possède aucun identifiant (clé primaire).`,
        targetKind: "entity",
        targetId: entity.id,
      });
    }

    const seenAttrNames = new Set<string>();
    for (const attr of entity.attributes) {
      const attrTrimmed = attr.name.trim();
      if (!attrTrimmed) {
        push({
          code: "EMPTY_ATTRIBUTE_NAME",
          severity: "error",
          message: `Un attribut de l'entité « ${trimmed || entity.id} » n'a pas de nom.`,
          targetKind: "entity",
          targetId: entity.id,
        });
        continue;
      }
      const normAttr = normalizeIdentifier(attrTrimmed, true);
      if (seenAttrNames.has(normAttr)) {
        push({
          code: "DUPLICATE_ATTRIBUTE_NAME",
          severity: "error",
          message: `Attribut en doublon « ${attrTrimmed} » dans l'entité « ${trimmed || entity.id} ».`,
          targetKind: "entity",
          targetId: entity.id,
        });
      } else {
        seenAttrNames.add(normAttr);
      }
    }
  }

  // Validate associations, cardinalities, relative identifiers
  const seenAssocNames = new Set<string>();
  const relativeIdGraph = new Map<string, string[]>();

  for (const assoc of mcd.associations) {
    const trimmed = assoc.name.trim();
    if (!trimmed) {
      push({
        code: "EMPTY_ASSOCIATION_NAME",
        severity: "error",
        message: "Une association doit avoir un nom.",
        targetKind: "association",
        targetId: assoc.id,
      });
    } else {
      const norm = normalizeIdentifier(trimmed, true);
      if (seenAssocNames.has(norm)) {
        push({
          code: "DUPLICATE_ASSOCIATION_NAME",
          severity: "warning",
          message: `Nom d'association en doublon : « ${trimmed} ».`,
          targetKind: "association",
          targetId: assoc.id,
        });
      } else {
        seenAssocNames.add(norm);
      }
    }

    if (assoc.links.length < 2) {
      push({
        code: "ASSOCIATION_TOO_FEW_LINKS",
        severity: "error",
        message: `L'association « ${trimmed || assoc.id} » doit relier au moins 2 pattes d'entité.`,
        targetKind: "association",
        targetId: assoc.id,
      });
    }

    const seenAssocAttrNames = new Set<string>();
    for (const attr of assoc.attributes) {
      const attrTrimmed = attr.name.trim();
      if (!attrTrimmed) {
        push({
          code: "EMPTY_ATTRIBUTE_NAME",
          severity: "error",
          message: `Un attribut de l'association « ${trimmed || assoc.id} » n'a pas de nom.`,
          targetKind: "association",
          targetId: assoc.id,
        });
        continue;
      }
      const normAttr = normalizeIdentifier(attrTrimmed, true);
      if (seenAssocAttrNames.has(normAttr)) {
        push({
          code: "DUPLICATE_ATTRIBUTE_NAME",
          severity: "error",
          message: `Attribut en doublon « ${attrTrimmed} » dans l'association « ${trimmed || assoc.id} ».`,
          targetKind: "association",
          targetId: assoc.id,
        });
      } else {
        seenAssocAttrNames.add(normAttr);
      }
    }

    for (const link of assoc.links) {
      if (!entityMap.has(link.entityId)) {
        push({
          code: "ASSOCIATION_UNKNOWN_ENTITY",
          severity: "error",
          message: `L'association « ${trimmed || assoc.id} » référence une entité introuvable (${link.entityId}).`,
          targetKind: "association",
          targetId: assoc.id,
        });
      }

      if (!isCardinalityValid(link.cardinality.min, link.cardinality.max)) {
        push({
          code: "INVALID_CARDINALITY",
          severity: "error",
          message: `Cardinalité invalide (${link.cardinality.min},${link.cardinality.max}) sur l'association « ${trimmed || assoc.id} ».`,
          targetKind: "association",
          targetId: assoc.id,
        });
      }

      if (link.isRelativeIdentifier) {
        if (assoc.links.length !== 2) {
          push({
            code: "RELATIVE_ID_NON_BINARY",
            severity: "error",
            message: `Un identifiant relatif sur « ${trimmed || assoc.id} » requiert une association binaire.`,
            targetKind: "association",
            targetId: assoc.id,
          });
        }
        if (isCardinalityMany(link.cardinality.max)) {
          push({
            code: "RELATIVE_ID_INVALID_CARDINALITY",
            severity: "error",
            message: `Un identifiant relatif sur « ${trimmed || assoc.id} » doit avoir une cardinalité maximale de 1 (ex. 1,1).`,
            targetKind: "association",
            targetId: assoc.id,
          });
        }
        const other = assoc.links.find((candidate) => candidate.id !== link.id);
        if (other && other.entityId !== link.entityId) {
          const deps = relativeIdGraph.get(link.entityId) ?? [];
          deps.push(other.entityId);
          relativeIdGraph.set(link.entityId, deps);
        }
      }
    }

    // Warn when a binary 1-N / 1-1 association carries attributes
    if (assoc.links.length === 2 && assoc.attributes.length > 0) {
      const [a, b] = assoc.links;
      const aMany = isCardinalityMany(a.cardinality.max);
      const bMany = isCardinalityMany(b.cardinality.max);
      if (!aMany || !bMany) {
        push({
          code: "ASSOCIATION_PROPERTIES_ON_FUNCTIONAL",
          severity: "warning",
          message: `L'association fonctionnelle « ${trimmed || assoc.id} » porte des propriétés : elles seront migrées dans la table portant la clé étrangère.`,
          targetKind: "association",
          targetId: assoc.id,
        });
      }
    }
  }

  for (const cyclicId of detectCycle(relativeIdGraph)) {
    const entity = entityMap.get(cyclicId);
    push({
      code: "RELATIVE_ID_CYCLE",
      severity: "error",
      message: `Cycle d'identifiants relatifs détecté impliquant l'entité « ${entity?.name ?? cyclicId} ».`,
      targetKind: "entity",
      targetId: cyclicId,
    });
  }

  // Validate logical inter-association constraints (XOR, OR, AND, EXCLUSION, INCLUSION)
  const assocMap = new Map(mcd.associations.map((a) => [a.id, a]));
  for (const constraint of mcd.constraints ?? []) {
    const uniqueIds = Array.from(new Set(constraint.associationIds));
    if (uniqueIds.length < 2) {
      push({
        code: "CONSTRAINT_TOO_FEW_ASSOCIATIONS",
        severity: "error",
        message: `Le connecteur logique ${constraint.operator} doit relier au moins 2 associations distinctes.`,
        targetKind: "constraint",
        targetId: constraint.id,
      });
      continue;
    }

    const resolvedAssocs = [];
    let hasMissing = false;
    for (const assocId of uniqueIds) {
      const assoc = assocMap.get(assocId);
      if (!assoc) {
        hasMissing = true;
        push({
          code: "CONSTRAINT_UNKNOWN_ASSOCIATION",
          severity: "error",
          message: `Le connecteur ${constraint.operator} référence une association introuvable (${assocId}).`,
          targetKind: "constraint",
          targetId: constraint.id,
        });
      } else {
        resolvedAssocs.push(assoc);
      }
    }

    if (!hasMissing && resolvedAssocs.length >= 2) {
      // Check that linked associations share at least one common entity
      const entitySets = resolvedAssocs.map(
        (a) => new Set(a.links.map((l) => l.entityId)),
      );
      const commonEntities = Array.from(entitySets[0]).filter((entId) =>
        entitySets.every((s) => s.has(entId)),
      );
      if (commonEntities.length === 0) {
        push({
          code: "CONSTRAINT_NO_COMMON_ENTITY",
          severity: "warning",
          message: `Le connecteur ${constraint.operator} relie des associations sans entité commune.`,
          targetKind: "constraint",
          targetId: constraint.id,
        });
      }
    }

    if (
      constraint.operator === "INCLUSION" &&
      constraint.sourceAssociationId &&
      !uniqueIds.includes(constraint.sourceAssociationId)
    ) {
      push({
        code: "CONSTRAINT_INCLUSION_INVALID_SOURCE",
        severity: "error",
        message: `L'association source de la contrainte d'inclusion (⇒) doit faire partie des associations reliées.`,
        targetKind: "constraint",
        targetId: constraint.id,
      });
    }
  }

  return diagnostics;
}
