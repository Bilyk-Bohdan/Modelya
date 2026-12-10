import { describe, expect, it } from "vitest";
import {
  createDefaultMldOptions,
  createEcommerceExampleProject,
  generateJmeriseSql,
  transformMcdToMld,
} from "@/core";

describe("exportJmerise (script MySQL calibré pour JMerise)", () => {
  it("trie les tables parents avant enfants avec contraintes FOREIGN KEY inline et ENGINE=InnoDB", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, createDefaultMldOptions());
    const sql = generateJmeriseSql(mld);

    expect(sql).toContain("CREATE TABLE client(");
    expect(sql).toContain("CREATE TABLE commande(");
    expect(sql).toContain(")ENGINE=InnoDB;");
    expect(sql).toContain("CONSTRAINT commande_PK PRIMARY KEY (id)");
    expect(sql).toContain(
      "FOREIGN KEY (client_id) REFERENCES client(id)",
    );

    // Table parente `client` déclarée strictement avant la table enfant `commande`
    expect(sql.indexOf("CREATE TABLE client(")).toBeLessThan(
      sql.indexOf("CREATE TABLE commande("),
    );
    // Table `commande` déclarée avant `ligne_commande`
    expect(sql.indexOf("CREATE TABLE commande(")).toBeLessThan(
      sql.indexOf("CREATE TABLE ligne_commande("),
    );

    // Aucune clause incompatible avec l'analyseur SQL de JMerise
    expect(sql).not.toContain("ALTER TABLE");
    expect(sql).not.toContain("CREATE INDEX");
    expect(sql).not.toContain("CHECK (");
  });
});
