import { describe, expect, it } from "vitest";
import {
  createDefaultMldOptions,
  createEcommerceExampleProject,
  formatMldRelationalText,
  transformMcdToMld,
} from "@/core";

describe("mldText (notation relationnelle textuelle)", () => {
  it("formate automatiquement chaque table avec ses colonnes et préfixe # sur les clés étrangères", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, {
      ...createDefaultMldOptions(),
      fkNamingConvention: "id_entity",
    });

    const text = formatMldRelationalText(mld);
    expect(text).toContain("client (id, email, date_inscription)");
    expect(text).toContain(
      "commande (id, date_commande, statut, #id_client)",
    );
    expect(text).toContain("#id_commande");
  });
});
