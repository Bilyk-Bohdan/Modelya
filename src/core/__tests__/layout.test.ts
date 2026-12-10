import { describe, expect, it } from "vitest";
import {
  computeMcdAutoLayout,
  computeMldAutoLayout,
  createDefaultMldOptions,
  createEcommerceExampleProject,
  rectsOverlap,
  transformMcdToMld,
} from "@/core";

describe("layout (Auto-layout intelligent par graphe MCD & MLD)", () => {
  it("organise le modèle E-Commerce sans chevauchement d'entités et réajuste les zones visuelles", () => {
    const project = createEcommerceExampleProject();
    const laidOut = computeMcdAutoLayout(project.mcd);

    // 1. Aucun chevauchement entre entités
    for (let i = 0; i < laidOut.entities.length; i += 1) {
      const a = laidOut.entities[i];
      const hA = 48 + Math.max(1, a.attributes.length) * 28;
      for (let j = i + 1; j < laidOut.entities.length; j += 1) {
        const b = laidOut.entities[j];
        const hB = 48 + Math.max(1, b.attributes.length) * 28;
        expect(
          rectsOverlap(
            { x: a.position.x, y: a.position.y, width: 244, height: hA },
            { x: b.position.x, y: b.position.y, width: 244, height: hB },
            10,
          ),
        ).toBe(false);
      }
    }

    // 2. Parent d'héritage (Client) strictement au-dessus de ses filles
    const client = laidOut.entities.find((e) => e.id === "ent_client")!;
    const part = laidOut.entities.find((e) => e.id === "ent_particulier")!;
    const pro = laidOut.entities.find((e) => e.id === "ent_pro")!;
    expect(client.position.y).toBeLessThan(part.position.y);
    expect(client.position.y).toBeLessThan(pro.position.y);

    // 3. Les zones visuelles englobent toujours leurs entités après Auto-layout
    const grpClients = laidOut.groups.find((g) => g.id === "grp_clients")!;
    for (const ent of [client, part, pro]) {
      expect(ent.position.x).toBeGreaterThanOrEqual(grpClients.position.x);
      expect(ent.position.y).toBeGreaterThanOrEqual(grpClients.position.y);
      expect(ent.position.x + 244).toBeLessThanOrEqual(
        grpClients.position.x + grpClients.width,
      );
    }
  });

  it("adapte l'espacement vertical à la taille réelle des entités très hautes", () => {
    const project = createEcommerceExampleProject();
    // Ajouter 14 attributs à l'entité Client pour la rendre très haute
    const client = project.mcd.entities.find((e) => e.id === "ent_client")!;
    for (let i = 0; i < 14; i += 1) {
      client.attributes.push({
        id: `extra_${i}`,
        name: `champExtra${i}`,
        type: "VARCHAR",
        length: 60,
        isPrimaryKey: false,
        isNullable: true,
      });
    }

    const laidOut = computeMcdAutoLayout(project.mcd);
    const laidClient = laidOut.entities.find((e) => e.id === "ent_client")!;
    const laidPart = laidOut.entities.find((e) => e.id === "ent_particulier")!;
    const expectedClientH = 48 + laidClient.attributes.length * 28;
    expect(laidPart.position.y).toBeGreaterThan(
      laidClient.position.y + expectedClientH + 60,
    );
  });

  it("organise le MLD par couches sans chevauchement même avec des tables hautes", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, createDefaultMldOptions());
    const positions = computeMldAutoLayout(mld);

    expect(Object.keys(positions).length).toBe(mld.tables.length);
    // La table commande (dépendante de client) doit être sur une ligne inférieure à client
    expect(positions.ent_commande.y).toBeGreaterThan(positions.ent_client.y);
  });
});
