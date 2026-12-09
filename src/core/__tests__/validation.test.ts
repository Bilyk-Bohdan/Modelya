import { describe, expect, it } from "vitest";
import {
  createEcommerceExampleProject,
  validateMcd,
  type McdModel,
} from "@/core";

describe("Validation Merise en direct (validateMcd)", () => {
  it("valide le modèle E-Commerce d'exemple sans aucune erreur ni avertissement", () => {
    const project = createEcommerceExampleProject();
    const diagnostics = validateMcd(project.mcd);
    expect(diagnostics).toEqual([]);
  });

  it("signale une entité sans clé primaire (sauf si elle hérite d'une entité parente)", () => {
    const mcd: McdModel = {
      groups: [],
      associations: [],
      entities: [
        {
          id: "e_parent",
          name: "Personne",
          position: { x: 0, y: 0 },
          attributes: [
            {
              id: "a1",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isNullable: false,
            },
          ],
        },
        {
          id: "e_child",
          name: "Etudiant",
          position: { x: 0, y: 100 },
          attributes: [
            {
              id: "a2",
              name: "ine",
              type: "VARCHAR",
              length: 20,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "e_orphan",
          name: "SansCle",
          position: { x: 200, y: 0 },
          attributes: [
            {
              id: "a3",
              name: "libelle",
              type: "VARCHAR",
              length: 50,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
      ],
      inheritances: [
        {
          id: "inh1",
          parentEntityId: "e_parent",
          childEntityIds: ["e_child"],
          constraint: "X",
          position: { x: 0, y: 50 },
        },
      ],
    };

    const diagnostics = validateMcd(mcd);
    const missingPk = diagnostics.filter((d) => d.code === "ENTITY_MISSING_PK");
    expect(missingPk).toHaveLength(1);
    expect(missingPk[0].targetId).toBe("e_orphan");
  });

  it("détecte les doublons de noms, cardinalités invalides, cycles d'héritage et d'identifiants relatifs", () => {
    const mcd: McdModel = {
      groups: [],
      entities: [
        {
          id: "e1",
          name: "Client",
          position: { x: 0, y: 0 },
          attributes: [
            {
              id: "a1",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isNullable: false,
            },
            {
              id: "a2",
              name: "ID",
              type: "INT",
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "e2",
          name: "client",
          position: { x: 100, y: 0 },
          attributes: [
            {
              id: "a3",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isNullable: false,
            },
          ],
        },
      ],
      associations: [
        {
          id: "assoc_bad",
          name: "LienInvalide",
          position: { x: 50, y: 50 },
          attributes: [
            {
              id: "aa1",
              name: "dateLien",
              type: "DATE",
              isPrimaryKey: false,
              isNullable: true,
            },
          ],
          links: [
            {
              id: "l1",
              entityId: "e1",
              cardinality: { min: "2", max: "1" },
            },
            {
              id: "l2",
              entityId: "e2",
              cardinality: { min: "0", max: "n" },
              isRelativeIdentifier: true,
            },
          ],
        },
        {
          id: "assoc_rel_1",
          name: "Rel1",
          position: { x: 50, y: 100 },
          attributes: [],
          links: [
            {
              id: "r1",
              entityId: "e1",
              cardinality: { min: "1", max: "1" },
              isRelativeIdentifier: true,
            },
            {
              id: "r2",
              entityId: "e2",
              cardinality: { min: "1", max: "n" },
            },
          ],
        },
        {
          id: "assoc_rel_2",
          name: "Rel2",
          position: { x: 50, y: 150 },
          attributes: [],
          links: [
            {
              id: "r3",
              entityId: "e2",
              cardinality: { min: "1", max: "1" },
              isRelativeIdentifier: true,
            },
            {
              id: "r4",
              entityId: "e1",
              cardinality: { min: "1", max: "n" },
            },
          ],
        },
      ],
      inheritances: [
        {
          id: "inh_a",
          parentEntityId: "e1",
          childEntityIds: ["e2"],
          constraint: "none",
          position: { x: 0, y: 0 },
        },
        {
          id: "inh_b",
          parentEntityId: "e2",
          childEntityIds: ["e1"],
          constraint: "none",
          position: { x: 0, y: 0 },
        },
      ],
    };

    const codes = new Set(validateMcd(mcd).map((d) => d.code));
    expect(codes.has("DUPLICATE_ENTITY_NAME")).toBe(true);
    expect(codes.has("DUPLICATE_ATTRIBUTE_NAME")).toBe(true);
    expect(codes.has("INVALID_CARDINALITY")).toBe(true);
    expect(codes.has("RELATIVE_ID_INVALID_CARDINALITY")).toBe(true);
    expect(codes.has("ASSOCIATION_PROPERTIES_ON_FUNCTIONAL")).toBe(true);
    expect(codes.has("RELATIVE_ID_CYCLE")).toBe(true);
    expect(codes.has("INHERITANCE_CYCLE")).toBe(true);
  });
});
