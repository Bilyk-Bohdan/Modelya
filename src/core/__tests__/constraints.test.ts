import { describe, expect, it } from "vitest";
import {
  createDefaultMldOptions,
  generateSql,
  renderMcdToSvg,
  transformMcdToMld,
  validateMcd,
  type LogicalConstraintOperator,
  type McdModel,
} from "@/core";

function buildPaymentMcd(
  operator: LogicalConstraintOperator,
  sourceAssociationId?: string,
): McdModel {
  return {
    groups: [
      {
        id: "grp_pay",
        name: "Paiements",
        position: { x: 20, y: 20 },
        width: 560,
        height: 360,
        color: "emerald",
      },
    ],
    inheritances: [],
    entities: [
      {
        id: "ent_paiement",
        name: "Paiement",
        position: { x: 80, y: 120 },
        color: "amber",
        attributes: [
          {
            id: "a_p_id",
            name: "id",
            type: "INT",
            isPrimaryKey: true,
            isAutoIncrement: true,
            isNullable: false,
          },
        ],
      },
      {
        id: "ent_carte",
        name: "CarteBancaire",
        position: { x: 420, y: 60 },
        attributes: [
          {
            id: "a_c_id",
            name: "id",
            type: "INT",
            isPrimaryKey: true,
            isNullable: false,
          },
        ],
      },
      {
        id: "ent_virement",
        name: "Virement",
        position: { x: 420, y: 220 },
        attributes: [
          {
            id: "a_v_id",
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
        id: "assoc_par_carte",
        name: "ParCarte",
        position: { x: 260, y: 80 },
        attributes: [],
        links: [
          {
            id: "l1",
            entityId: "ent_paiement",
            cardinality: { min: "0", max: "1" },
          },
          {
            id: "l2",
            entityId: "ent_carte",
            cardinality: { min: "0", max: "n" },
          },
        ],
      },
      {
        id: "assoc_par_virement",
        name: "ParVirement",
        position: { x: 260, y: 200 },
        attributes: [],
        links: [
          {
            id: "l3",
            entityId: "ent_paiement",
            cardinality: { min: "0", max: "1" },
          },
          {
            id: "l4",
            entityId: "ent_virement",
            cardinality: { min: "0", max: "n" },
          },
        ],
      },
    ],
    constraints: [
      {
        id: "cst_mode",
        operator,
        associationIds: ["assoc_par_carte", "assoc_par_virement"],
        sourceAssociationId,
        position: { x: 270, y: 140 },
      },
    ],
  };
}

describe("Contraintes logiques inter-associations (validation, MLD, SQL, SVG)", () => {
  it("traduit XOR, OR, AND, EXCLUSION et INCLUSION en contraintes SQL CHECK valides", () => {
    const cases: Array<{
      operator: LogicalConstraintOperator;
      source?: string;
      expectedSnippet: string;
    }> = [
      { operator: "XOR", expectedSnippet: "= 1" },
      { operator: "OR", expectedSnippet: "IS NOT NULL OR" },
      { operator: "EXCLUSION", expectedSnippet: "<= 1" },
      { operator: "AND", expectedSnippet: "IS NULL" },
      {
        operator: "INCLUSION",
        source: "assoc_par_carte",
        expectedSnippet: "IS NULL OR",
      },
    ];

    for (const c of cases) {
      const mcd = buildPaymentMcd(c.operator, c.source);
      const diags = validateMcd(mcd);
      expect(diags.filter((d) => d.severity === "error")).toHaveLength(0);

      const mld = transformMcdToMld(mcd, createDefaultMldOptions());
      const paiementTable = mld.tables.find((t) => t.name === "paiement");
      expect(paiementTable).toBeDefined();
      expect(paiementTable!.checkConstraints).toHaveLength(1);
      expect(paiementTable!.checkConstraints![0].expression).toContain(
        c.expectedSnippet,
      );

      for (const dialect of ["postgresql", "mysql", "sqlite"] as const) {
        const sql = generateSql(mld, dialect);
        expect(sql).toContain("CONSTRAINT ck_paiement_");
        expect(sql).toContain("CHECK (");
      }
    }
  });

  it("détecte les contraintes invalides dans validateMcd", () => {
    const mcd = buildPaymentMcd("INCLUSION", "assoc_inexistante");
    mcd.constraints!.push({
      id: "cst_short",
      operator: "XOR",
      associationIds: ["assoc_par_carte"],
      position: { x: 0, y: 0 },
    });

    const diags = validateMcd(mcd);
    const codes = diags.map((d) => d.code);
    expect(codes).toContain("CONSTRAINT_INCLUSION_INVALID_SOURCE");
    expect(codes).toContain("CONSTRAINT_TOO_FEW_ASSOCIATIONS");
  });

  it("émet une note SQL explicative pour une contrainte sur des associations N-N", () => {
    const mcd = buildPaymentMcd("XOR");
    // Transformer les deux associations en N-N (tables associatives distinctes)
    mcd.associations[0].links[0].cardinality = { min: "0", max: "n" };
    mcd.associations[1].links[0].cardinality = { min: "0", max: "n" };

    const mld = transformMcdToMld(mcd, createDefaultMldOptions());
    expect(mld.constraintNotes?.length).toBeGreaterThan(0);

    const sql = generateSql(mld, "postgresql");
    expect(sql).toContain("Contraintes logiques inter-tables");
    expect(sql).toContain("XOR");
  });

  it("exporte les zones visuelles, les couleurs d'entité et les contraintes logiques en SVG", () => {
    const mcd = buildPaymentMcd("XOR");
    const svg = renderMcdToSvg(mcd, { theme: "dark" });

    expect(svg).toContain("Paiements");
    expect(svg).toContain("XOR");
    expect(svg).toContain("stroke-dasharray=\"6 4\"");
    // Couleur ambre en mode sombre (#FBBF24) pour l'entité Paiement
    expect(svg).toContain("#FBBF24");
  });
});
