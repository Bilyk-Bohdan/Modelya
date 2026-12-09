import { describe, expect, it } from "vitest";
import {
  createEcommerceExampleProject,
  transformMcdToMld,
  type McdModel,
} from "@/core";

describe("Moteur de transformation MCD → MLD (transformMcdToMld)", () => {
  it("transforme correctement le modèle E-Commerce complet (stratégie joined par défaut)", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, project.mldOptions);

    const byName = new Map(mld.tables.map((t) => [t.name, t]));

    // 8 entités + 1 table d'association N-N (stocke) = 9 tables
    expect(mld.tables).toHaveLength(9);
    expect(byName.has("client")).toBe(true);
    expect(byName.has("client_particulier")).toBe(true);
    expect(byName.has("client_professionnel")).toBe(true);
    expect(byName.has("commande")).toBe(true);
    expect(byName.has("ligne_commande")).toBe(true);
    expect(byName.has("produit")).toBe(true);
    expect(byName.has("categorie")).toBe(true);
    expect(byName.has("entrepot")).toBe(true);
    expect(byName.has("stocke")).toBe(true);

    // Héritage joined : client_particulier a client_id comme PK + FK ON DELETE CASCADE
    const part = byName.get("client_particulier")!;
    expect(part.primaryKey).toEqual(["client_id"]);
    expect(part.foreignKeys[0]).toMatchObject({
      columns: ["client_id"],
      targetTableName: "client",
      targetColumns: ["id"],
      onDelete: "CASCADE",
    });

    // Association 1-N (Client 0,n -- 1,1 Commande) -> FK client_id NOT NULL sur commande
    const commande = byName.get("commande")!;
    const cliFkCol = commande.columns.find((c) => c.name === "client_id");
    expect(cliFkCol).toBeDefined();
    expect(cliFkCol?.isForeignKey).toBe(true);
    expect(cliFkCol?.isNullable).toBe(false);

    // Identifiant relatif (Commande 1,n -- 1,1_rel LigneCommande) -> PK composite (commande_id, numero_ligne)
    const ligne = byName.get("ligne_commande")!;
    expect(ligne.primaryKey).toEqual(["commande_id", "numero_ligne"]);
    expect(
      ligne.foreignKeys.find((fk) => fk.targetTableName === "commande")
        ?.onDelete,
    ).toBe("CASCADE");

    // Association réflexive (Categorie 0,n [categorieParente] -- 0,1 Categorie) -> FK nullable categorie_parente_id
    const categorie = byName.get("categorie")!;
    const parentFkCol = categorie.columns.find(
      (c) => c.name === "categorie_parente_id",
    );
    expect(parentFkCol).toBeDefined();
    expect(parentFkCol?.isNullable).toBe(true);
    expect(parentFkCol?.references?.tableName).toBe("categorie");

    // Association N-N porteuse (Stocke) -> PK composite (produit_id, entrepot_id) + quantite_stock
    const stocke = byName.get("stocke")!;
    expect(stocke.primaryKey).toEqual(["produit_id", "entrepot_id"]);
    expect(stocke.columns.some((c) => c.name === "quantite_stock")).toBe(true);

    // Auto-indexation des FK non-préfixes de PK
    expect(
      commande.indexes.some(
        (idx) => idx.columns.length === 1 && idx.columns[0] === "client_id",
      ),
    ).toBe(true);
    // Sur stocke, produit_id est préfixe de la PK -> pas d'index redondant, mais entrepot_id est indexé
    expect(
      stocke.indexes.some(
        (idx) => idx.columns.length === 1 && idx.columns[0] === "produit_id",
      ),
    ).toBe(false);
    expect(
      stocke.indexes.some(
        (idx) => idx.columns.length === 1 && idx.columns[0] === "entrepot_id",
      ),
    ).toBe(true);
  });

  it("gère la stratégie d'héritage single_table avec colonne discriminante", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, {
      ...project.mldOptions,
      defaultInheritanceStrategy: "single_table",
    });

    const names = mld.tables.map((t) => t.name);
    expect(names).toContain("client");
    expect(names).not.toContain("client_particulier");
    expect(names).not.toContain("client_professionnel");

    const client = mld.tables.find((t) => t.name === "client")!;
    const colNames = client.columns.map((c) => c.name);
    expect(colNames).toContain("type_client");
    expect(colNames).toContain("prenom");
    expect(colNames).toContain("raison_sociale");
    // Les attributs des sous-classes deviennent nullables en single_table
    expect(client.columns.find((c) => c.name === "prenom")?.isNullable).toBe(
      true,
    );
  });

  it("gère la stratégie table_per_class sur un héritage total (XT) en omettant la table abstraite", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, {
      ...project.mldOptions,
      defaultInheritanceStrategy: "table_per_class",
    });

    const names = mld.tables.map((t) => t.name);
    expect(names).not.toContain("client");
    expect(names).toContain("client_particulier");
    expect(names).toContain("client_professionnel");

    const part = mld.tables.find((t) => t.name === "client_particulier")!;
    expect(part.primaryKey).toEqual(["id"]);
    expect(part.columns.map((c) => c.name)).toContain("email");
    expect(part.columns.map((c) => c.name)).toContain("prenom");
  });

  it("transforme les associations 1-1 (UNIQUE) et ternaires (n-aires)", () => {
    const mcd: McdModel = {
      groups: [],
      inheritances: [],
      entities: [
        {
          id: "e_user",
          name: "Utilisateur",
          position: { x: 0, y: 0 },
          attributes: [
            {
              id: "u1",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isNullable: false,
            },
          ],
        },
        {
          id: "e_profile",
          name: "Profil",
          position: { x: 200, y: 0 },
          attributes: [
            {
              id: "p1",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isNullable: false,
            },
          ],
        },
        {
          id: "e_proj",
          name: "Projet",
          position: { x: 0, y: 200 },
          attributes: [
            {
              id: "pr1",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isNullable: false,
            },
          ],
        },
        {
          id: "e_role",
          name: "Role",
          position: { x: 200, y: 200 },
          attributes: [
            {
              id: "ro1",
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
          id: "a_1to1",
          name: "PossedeProfil",
          position: { x: 100, y: 0 },
          attributes: [],
          links: [
            {
              id: "l1",
              entityId: "e_user",
              cardinality: { min: "0", max: "1" },
            },
            {
              id: "l2",
              entityId: "e_profile",
              cardinality: { min: "1", max: "1" },
            },
          ],
        },
        {
          id: "a_ternary",
          name: "Affectation",
          position: { x: 100, y: 200 },
          attributes: [
            {
              id: "af1",
              name: "dateDebut",
              type: "DATE",
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
          links: [
            {
              id: "t1",
              entityId: "e_user",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "t2",
              entityId: "e_proj",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "t3",
              entityId: "e_role",
              cardinality: { min: "0", max: "n" },
            },
          ],
        },
      ],
    };

    const mld = transformMcdToMld(mcd);
    const user = mld.tables.find((t) => t.name === "utilisateur")!;
    // Le côté 0,1 (Utilisateur) reçoit la FK UNIQUE nullable vers Profil
    const profilFk = user.columns.find((c) => c.name === "profil_id");
    expect(profilFk?.isForeignKey).toBe(true);
    expect(profilFk?.isUnique).toBe(true);
    expect(profilFk?.isNullable).toBe(true);

    // L'association ternaire produit une table avec 3 colonnes PK + date_debut
    const affectation = mld.tables.find((t) => t.name === "affectation")!;
    expect(affectation.primaryKey).toEqual([
      "utilisateur_id",
      "projet_id",
      "role_id",
    ]);
    expect(affectation.columns.some((c) => c.name === "date_debut")).toBe(true);
  });

  it("préserve les positions manuelles, les noms personnalisés et la convention id_entity", () => {
    const project = createEcommerceExampleProject();
    const mld = transformMcdToMld(project.mcd, {
      ...project.mldOptions,
      fkNamingConvention: "id_entity",
      tableOverrides: {
        ent_commande: {
          tableName: "orders_custom",
          position: { x: 999, y: 777 },
        },
      },
    });

    const orders = mld.tables.find((t) => t.sourceId === "ent_commande")!;
    expect(orders.name).toBe("orders_custom");
    expect(orders.position).toEqual({ x: 999, y: 777 });
    expect(orders.columns.some((c) => c.name === "id_client")).toBe(true);
  });
});
