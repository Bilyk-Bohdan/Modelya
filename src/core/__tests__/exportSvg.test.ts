import { describe, expect, it } from "vitest";
import {
  generateSql,
  PROJECT_TEMPLATES,
  renderMcdToSvg,
  renderMldToSvg,
  transformMcdToMld,
  validateMcd,
} from "@/core";

describe("Export vectoriel SVG & Modèles d'exemple intégrés", () => {
  it("valide que tous les modèles d'exemple intégrés sont valides et produisent du SQL", () => {
    expect(PROJECT_TEMPLATES.length).toBeGreaterThanOrEqual(3);

    for (const template of PROJECT_TEMPLATES) {
      const project = template.create();
      const diagnostics = validateMcd(project.mcd);
      expect(diagnostics).toEqual([]);

      const mld = transformMcdToMld(project.mcd, project.mldOptions);
      expect(mld.tables.length).toBeGreaterThan(0);

      for (const dialect of ["postgresql", "mysql", "sqlite"] as const) {
        const sql = generateSql(mld, dialect, { projectName: project.name });
        expect(sql).toContain("CREATE TABLE");
      }
    }
  });

  it("génère un SVG MCD complet en thème sombre et clair (traits orthogonaux et droits)", () => {
    const project = PROJECT_TEMPLATES[0].create();

    const darkOrthoSvg = renderMcdToSvg(project.mcd, {
      theme: "dark",
      title: project.name,
      edgeRouting: "orthogonal",
    });
    expect(darkOrthoSvg.startsWith("<svg")).toBe(true);
    expect(darkOrthoSvg).toContain("#0C0D10");
    expect(darkOrthoSvg).toContain("Client");
    expect(darkOrthoSvg).toContain("LigneCommande");
    expect(darkOrthoSvg).toContain("Stocke");
    expect(darkOrthoSvg).toContain("XT");

    const lightStraightSvg = renderMcdToSvg(project.mcd, {
      theme: "light",
      title: project.name,
      edgeRouting: "straight",
    });
    expect(lightStraightSvg).toContain("#F4F5F7");
    expect(lightStraightSvg).toContain("Concerne");
  });

  it("génère un SVG MLD complet avec flèches de clés étrangères et badges PK/FK", () => {
    const project = PROJECT_TEMPLATES[0].create();
    const mld = transformMcdToMld(project.mcd, project.mldOptions);

    const svg = renderMldToSvg(mld, {
      theme: "dark",
      title: project.name,
    });
    expect(svg).toContain('id="fk-arrow"');
    expect(svg).toContain("ligne_commande");
    expect(svg).toContain("client_id");
    expect(svg).toContain(">PK<");
    expect(svg).toContain(">FK<");
  });
});
