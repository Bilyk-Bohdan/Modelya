import { describe, expect, it } from "vitest";
import {
  applyMldTextToMcd,
  createDefaultMldOptions,
  createEmptyProject,
  formatMldRelationalText,
  generateSql,
  transformMcdToMld,
} from "@/core";

describe("mldParser (écriture du MLD en texte -> MCD + MLD + SQL)", () => {
  it("parse l'exemple simple clients/commandes et synchronise MCD, MLD et SQL sans perte", () => {
    const empty = createEmptyProject("Boutique");
    const input = `
      clients (id_client, nom, email)
      commandes (id_commande, date_commande, #id_client)
    `;

    const res = applyMldTextToMcd(input, empty.mcd);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.mcd.entities).toHaveLength(2);
    expect(res.mcd.associations).toHaveLength(1);

    const mld = transformMcdToMld(res.mcd, createDefaultMldOptions());
    const roundTrip = formatMldRelationalText(mld);
    expect(roundTrip).toContain("clients (id_client, nom, email)");
    expect(roundTrip).toContain(
      "commandes (id_commande, date_commande, #id_client)",
    );

    const sql = generateSql(mld, "postgresql");
    expect(sql).toContain("CREATE TABLE clients");
    expect(sql).toContain("CREATE TABLE commandes");
    expect(sql).toContain(
      "FOREIGN KEY (id_client) REFERENCES clients (id_client)",
    );
  });

  it("détecte les tables associatives N-N et les types explicites", () => {
    const empty = createEmptyProject("Fac");
    const input = `
      etudiants (id_etudiant, nom)
      modules (code_module: VARCHAR(16), intitule)
      inscriptions (#id_etudiant, #code_module, note: DECIMAL(4,2))
    `;

    const res = applyMldTextToMcd(input, empty.mcd);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // 2 entités + 1 association N-N porteuse "inscriptions"
    expect(res.mcd.entities).toHaveLength(2);
    expect(res.mcd.associations).toHaveLength(1);
    expect(res.mcd.associations[0].name).toBe("inscriptions");
    expect(res.mcd.associations[0].attributes[0].name).toBe("note");
    expect(res.mcd.associations[0].attributes[0].type).toBe("DECIMAL");
  });

  it("signale clairement les erreurs de syntaxe et les clés étrangères inconnues", () => {
    const empty = createEmptyProject("Err");
    const badSyntax = applyMldTextToMcd("ligne invalide sans parentheses", empty.mcd);
    expect(badSyntax.ok).toBe(false);

    const unknownFk = applyMldTextToMcd(
      "commandes (id_commande, #id_inconnu)",
      empty.mcd,
    );
    expect(unknownFk.ok).toBe(false);
    if (!unknownFk.ok) {
      expect(unknownFk.errors[0].lineNumber).toBe(1);
      expect(unknownFk.errors[0].messageFr).toContain("#id_inconnu");
    }
  });
});
