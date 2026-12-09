import { createDefaultMldOptions } from "./serialization";
import { MODELYA_SCHEMA_VERSION, type ModelyaProject } from "./types";

/**
 * Rich built-in E-commerce Merise model demonstrating:
 * - Standard entities with primary keys & constraints
 * - Inheritance / specialization (Client -> ClientParticulier / ClientProfessionnel, XT)
 * - 1-N associations (Client -> Commande, Categorie -> Produit, Produit -> LigneCommande)
 * - Reflexive 1-N association (Categorie -> Categorie parent)
 * - Weak entity / relative identifier (Commande -> LigneCommande)
 * - N-N association carrying attributes (Produit <-> Entrepot with quantite_stock)
 */
export function createEcommerceExampleProject(): ModelyaProject {
  const timestamp = "2026-12-09T12:00:00.000Z";
  return {
    schemaVersion: MODELYA_SCHEMA_VERSION,
    id: "example_ecommerce",
    name: "E-Commerce (Exemple Merise)",
    description:
      "Modèle de démonstration couvrant entités, héritage XT, entité faible (identifiant relatif), association réflexive et N-N porteuse.",
    createdAt: timestamp,
    updatedAt: timestamp,
    mldOptions: createDefaultMldOptions(),
    mcd: {
      groups: [
        {
          id: "grp_clients",
          name: "Clients & Comptes",
          position: { x: 40, y: 40 },
          width: 480,
          height: 360,
        },
        {
          id: "grp_catalogue",
          name: "Catalogue & Stock",
          position: { x: 640, y: 40 },
          width: 560,
          height: 440,
        },
      ],
      entities: [
        {
          id: "ent_client",
          name: "Client",
          position: { x: 200, y: 40 },
          groupId: "grp_clients",
          comment: "Compte client de la boutique",
          attributes: [
            {
              id: "attr_cli_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "attr_cli_email",
              name: "email",
              type: "VARCHAR",
              length: 255,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
            {
              id: "attr_cli_created",
              name: "dateInscription",
              type: "DATETIME",
              isPrimaryKey: false,
              isNullable: false,
              defaultValue: "CURRENT_TIMESTAMP",
            },
          ],
        },
        {
          id: "ent_particulier",
          name: "ClientParticulier",
          position: { x: 40, y: 280 },
          groupId: "grp_clients",
          attributes: [
            {
              id: "attr_part_prenom",
              name: "prenom",
              type: "VARCHAR",
              length: 100,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "attr_part_nom",
              name: "nom",
              type: "VARCHAR",
              length: 100,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_pro",
          name: "ClientProfessionnel",
          position: { x: 340, y: 280 },
          groupId: "grp_clients",
          attributes: [
            {
              id: "attr_pro_raison",
              name: "raisonSociale",
              type: "VARCHAR",
              length: 180,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "attr_pro_siret",
              name: "siret",
              type: "CHAR",
              length: 14,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
          ],
        },
        {
          id: "ent_commande",
          name: "Commande",
          position: { x: 40, y: 520 },
          comment: "Commande passée par un client",
          attributes: [
            {
              id: "attr_cmd_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "attr_cmd_date",
              name: "dateCommande",
              type: "DATETIME",
              isPrimaryKey: false,
              isNullable: false,
              defaultValue: "CURRENT_TIMESTAMP",
            },
            {
              id: "attr_cmd_statut",
              name: "statut",
              type: "VARCHAR",
              length: 30,
              isPrimaryKey: false,
              isNullable: false,
              defaultValue: "EN_ATTENTE",
            },
          ],
        },
        {
          id: "ent_ligne",
          name: "LigneCommande",
          position: { x: 520, y: 520 },
          comment: "Entité faible identifiée relativement à sa commande",
          attributes: [
            {
              id: "attr_lig_num",
              name: "numeroLigne",
              type: "SMALLINT",
              isPrimaryKey: true,
              isNullable: false,
            },
            {
              id: "attr_lig_qte",
              name: "quantite",
              type: "INT",
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "attr_lig_prix",
              name: "prixUnitaire",
              type: "DECIMAL",
              length: 10,
              scale: 2,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_produit",
          name: "Produit",
          position: { x: 960, y: 280 },
          groupId: "grp_catalogue",
          attributes: [
            {
              id: "attr_prod_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "attr_prod_sku",
              name: "sku",
              type: "VARCHAR",
              length: 64,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
            {
              id: "attr_prod_nom",
              name: "libelle",
              type: "VARCHAR",
              length: 180,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "attr_prod_prix",
              name: "prixHT",
              type: "DECIMAL",
              length: 10,
              scale: 2,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_categorie",
          name: "Categorie",
          position: { x: 960, y: 40 },
          groupId: "grp_catalogue",
          attributes: [
            {
              id: "attr_cat_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "attr_cat_nom",
              name: "nom",
              type: "VARCHAR",
              length: 120,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_entrepot",
          name: "Entrepot",
          position: { x: 1360, y: 280 },
          groupId: "grp_catalogue",
          attributes: [
            {
              id: "attr_ent_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "attr_ent_ville",
              name: "ville",
              type: "VARCHAR",
              length: 120,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
      ],
      inheritances: [
        {
          id: "inh_client",
          parentEntityId: "ent_client",
          childEntityIds: ["ent_particulier", "ent_pro"],
          constraint: "XT",
          position: { x: 290, y: 195 },
        },
      ],
      associations: [
        {
          id: "assoc_passe",
          name: "Passe",
          position: { x: 180, y: 375 },
          attributes: [],
          links: [
            {
              id: "lnk_passe_cli",
              entityId: "ent_client",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "lnk_passe_cmd",
              entityId: "ent_commande",
              cardinality: { min: "1", max: "1" },
            },
          ],
        },
        {
          id: "assoc_contient",
          name: "Contient",
          position: { x: 330, y: 460 },
          attributes: [],
          links: [
            {
              id: "lnk_contient_cmd",
              entityId: "ent_commande",
              cardinality: { min: "1", max: "n" },
            },
            {
              id: "lnk_contient_lig",
              entityId: "ent_ligne",
              cardinality: { min: "1", max: "1" },
              isRelativeIdentifier: true,
            },
          ],
        },
        {
          id: "assoc_concerne",
          name: "Concerne",
          position: { x: 580, y: 375 },
          attributes: [],
          links: [
            {
              id: "lnk_conc_prod",
              entityId: "ent_produit",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "lnk_conc_lig",
              entityId: "ent_ligne",
              cardinality: { min: "1", max: "1" },
            },
          ],
        },
        {
          id: "assoc_appartient",
          name: "Appartient",
          position: { x: 680, y: 180 },
          attributes: [],
          links: [
            {
              id: "lnk_app_cat",
              entityId: "ent_categorie",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "lnk_app_prod",
              entityId: "ent_produit",
              cardinality: { min: "1", max: "1" },
            },
          ],
        },
        {
          id: "assoc_sous_cat",
          name: "SousCategorie",
          position: { x: 1360, y: 60 },
          attributes: [],
          links: [
            {
              id: "lnk_scat_parent",
              entityId: "ent_categorie",
              cardinality: { min: "0", max: "n" },
              role: "categorieParente",
            },
            {
              id: "lnk_scat_enfant",
              entityId: "ent_categorie",
              cardinality: { min: "0", max: "1" },
            },
          ],
        },
        {
          id: "assoc_stocke",
          name: "Stocke",
          position: { x: 1160, y: 520 },
          comment: "Quantité disponible d'un produit par entrepôt",
          attributes: [
            {
              id: "attr_stk_qte",
              name: "quantiteStock",
              type: "INT",
              isPrimaryKey: false,
              isNullable: false,
              defaultValue: "0",
            },
          ],
          links: [
            {
              id: "lnk_stk_prod",
              entityId: "ent_produit",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "lnk_stk_ent",
              entityId: "ent_entrepot",
              cardinality: { min: "0", max: "n" },
            },
          ],
        },
      ],
    },
  };
}
