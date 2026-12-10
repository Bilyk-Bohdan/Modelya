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
          position: { x: 10, y: 0 },
          width: 600,
          height: 430,
          color: "indigo",
        },
        {
          id: "grp_catalogue",
          name: "Catalogue & Stock",
          position: { x: 920, y: 0 },
          width: 710,
          height: 470,
          color: "cyan",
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
          position: { x: 185, y: 400 },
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
          position: { x: 345, y: 575 },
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
          position: { x: 800, y: 465 },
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
          position: { x: 1020, y: 195 },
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

/**
 * University / IUT Merise template demonstrating:
 * - Ternary (n-ary) association: Seance (Enseignant + Module + Salle) with horaire
 * - N-N association carrying attributes: Inscription (Etudiant <-> Module with note)
 * - 1-N association: Departement -> Enseignant & Departement -> Module
 */
export function createUniversityExampleProject(): ModelyaProject {
  const timestamp = "2026-12-09T12:00:00.000Z";
  return {
    schemaVersion: MODELYA_SCHEMA_VERSION,
    id: "example_university",
    name: "Gestion Universitaire / IUT",
    description:
      "Modèle pédagogique avec association ternaire (Séance), N-N porteuse de notes (Inscription) et départements.",
    createdAt: timestamp,
    updatedAt: timestamp,
    mldOptions: createDefaultMldOptions(),
    mcd: {
      groups: [],
      inheritances: [],
      entities: [
        {
          id: "ent_etudiant",
          name: "Etudiant",
          position: { x: 60, y: 60 },
          attributes: [
            {
              id: "u_et_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "u_et_num",
              name: "numeroEtudiant",
              type: "VARCHAR",
              length: 20,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
            {
              id: "u_et_nom",
              name: "nom",
              type: "VARCHAR",
              length: 100,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "u_et_prenom",
              name: "prenom",
              type: "VARCHAR",
              length: 100,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_module",
          name: "Module",
          position: { x: 560, y: 60 },
          attributes: [
            {
              id: "u_mod_code",
              name: "codeModule",
              type: "VARCHAR",
              length: 16,
              isPrimaryKey: true,
              isNullable: false,
            },
            {
              id: "u_mod_intitule",
              name: "intitule",
              type: "VARCHAR",
              length: 160,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "u_mod_ects",
              name: "creditsEcts",
              type: "SMALLINT",
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_enseignant",
          name: "Enseignant",
          position: { x: 60, y: 380 },
          attributes: [
            {
              id: "u_ens_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "u_ens_nom",
              name: "nom",
              type: "VARCHAR",
              length: 100,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "u_ens_email",
              name: "email",
              type: "VARCHAR",
              length: 255,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
          ],
        },
        {
          id: "ent_salle",
          name: "Salle",
          position: { x: 560, y: 380 },
          attributes: [
            {
              id: "u_sal_code",
              name: "codeSalle",
              type: "VARCHAR",
              length: 20,
              isPrimaryKey: true,
              isNullable: false,
            },
            {
              id: "u_sal_cap",
              name: "capacite",
              type: "INT",
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "ent_departement",
          name: "Departement",
          position: { x: 1040, y: 220 },
          attributes: [
            {
              id: "u_dep_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "u_dep_nom",
              name: "nom",
              type: "VARCHAR",
              length: 120,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
          ],
        },
      ],
      associations: [
        {
          id: "assoc_inscription",
          name: "Inscription",
          position: { x: 350, y: 80 },
          attributes: [
            {
              id: "u_ins_annee",
              name: "anneeUniversitaire",
              type: "VARCHAR",
              length: 9,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "u_ins_note",
              name: "noteFinale",
              type: "DECIMAL",
              length: 4,
              scale: 2,
              isPrimaryKey: false,
              isNullable: true,
            },
          ],
          links: [
            {
              id: "u_lnk_ins_et",
              entityId: "ent_etudiant",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "u_lnk_ins_mod",
              entityId: "ent_module",
              cardinality: { min: "0", max: "n" },
            },
          ],
        },
        {
          id: "assoc_seance",
          name: "Seance",
          position: { x: 350, y: 310 },
          comment: "Association ternaire reliant Enseignant, Module et Salle",
          attributes: [
            {
              id: "u_sea_debut",
              name: "dateHeureDebut",
              type: "DATETIME",
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "u_sea_duree",
              name: "dureeMinutes",
              type: "SMALLINT",
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
          links: [
            {
              id: "u_lnk_sea_ens",
              entityId: "ent_enseignant",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "u_lnk_sea_mod",
              entityId: "ent_module",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "u_lnk_sea_sal",
              entityId: "ent_salle",
              cardinality: { min: "0", max: "n" },
            },
          ],
        },
        {
          id: "assoc_rattache",
          name: "Rattache",
          position: { x: 820, y: 140 },
          attributes: [],
          links: [
            {
              id: "u_lnk_rat_dep",
              entityId: "ent_departement",
              cardinality: { min: "1", max: "n" },
            },
            {
              id: "u_lnk_rat_mod",
              entityId: "ent_module",
              cardinality: { min: "1", max: "1" },
            },
          ],
        },
      ],
    },
  };
}

/**
 * Library & Loans Merise template demonstrating:
 * - Weak entity / relative identifier (Ouvrage -> Exemplaire)
 * - N-N association (Ouvrage <-> Auteur)
 * - 1-N loan tracking (Adherent -> Emprunt <- Exemplaire)
 */
export function createLibraryExampleProject(): ModelyaProject {
  const timestamp = "2026-12-09T12:00:00.000Z";
  return {
    schemaVersion: MODELYA_SCHEMA_VERSION,
    id: "example_library",
    name: "Bibliothèque & Emprunts",
    description:
      "Gestion d'ouvrages, auteurs (N-N), exemplaires (entité faible) et emprunts d'adhérents.",
    createdAt: timestamp,
    updatedAt: timestamp,
    mldOptions: createDefaultMldOptions(),
    mcd: {
      groups: [],
      inheritances: [],
      entities: [
        {
          id: "lib_auteur",
          name: "Auteur",
          position: { x: 60, y: 60 },
          attributes: [
            {
              id: "la_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "la_nom",
              name: "nomComplet",
              type: "VARCHAR",
              length: 140,
              isPrimaryKey: false,
              isNullable: false,
            },
          ],
        },
        {
          id: "lib_ouvrage",
          name: "Ouvrage",
          position: { x: 540, y: 60 },
          attributes: [
            {
              id: "lo_isbn",
              name: "isbn",
              type: "VARCHAR",
              length: 20,
              isPrimaryKey: true,
              isNullable: false,
            },
            {
              id: "lo_titre",
              name: "titre",
              type: "VARCHAR",
              length: 200,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "lo_annee",
              name: "anneePublication",
              type: "SMALLINT",
              isPrimaryKey: false,
              isNullable: true,
            },
          ],
        },
        {
          id: "lib_exemplaire",
          name: "Exemplaire",
          position: { x: 1020, y: 60 },
          comment: "Entité faible identifiée relativement à son ouvrage",
          attributes: [
            {
              id: "le_num",
              name: "numeroExemplaire",
              type: "SMALLINT",
              isPrimaryKey: true,
              isNullable: false,
            },
            {
              id: "le_etat",
              name: "etat",
              type: "VARCHAR",
              length: 30,
              isPrimaryKey: false,
              isNullable: false,
              defaultValue: "BON",
            },
          ],
        },
        {
          id: "lib_adherent",
          name: "Adherent",
          position: { x: 540, y: 380 },
          attributes: [
            {
              id: "lad_id",
              name: "id",
              type: "INT",
              isPrimaryKey: true,
              isAutoIncrement: true,
              isNullable: false,
            },
            {
              id: "lad_nom",
              name: "nom",
              type: "VARCHAR",
              length: 120,
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "lad_email",
              name: "email",
              type: "VARCHAR",
              length: 255,
              isPrimaryKey: false,
              isNullable: false,
              isUnique: true,
            },
          ],
        },
      ],
      associations: [
        {
          id: "lib_ecrit",
          name: "Ecrit",
          position: { x: 330, y: 80 },
          attributes: [],
          links: [
            {
              id: "ll_ec_aut",
              entityId: "lib_auteur",
              cardinality: { min: "1", max: "n" },
            },
            {
              id: "ll_ec_ouv",
              entityId: "lib_ouvrage",
              cardinality: { min: "1", max: "n" },
            },
          ],
        },
        {
          id: "lib_possede_ex",
          name: "Possede",
          position: { x: 800, y: 80 },
          attributes: [],
          links: [
            {
              id: "ll_ex_ouv",
              entityId: "lib_ouvrage",
              cardinality: { min: "1", max: "n" },
            },
            {
              id: "ll_ex_ex",
              entityId: "lib_exemplaire",
              cardinality: { min: "1", max: "1" },
              isRelativeIdentifier: true,
            },
          ],
        },
        {
          id: "lib_emprunte",
          name: "Emprunt",
          position: { x: 830, y: 360 },
          attributes: [
            {
              id: "lem_date",
              name: "dateEmprunt",
              type: "DATE",
              isPrimaryKey: false,
              isNullable: false,
            },
            {
              id: "lem_retour",
              name: "dateRetour",
              type: "DATE",
              isPrimaryKey: false,
              isNullable: true,
            },
          ],
          links: [
            {
              id: "ll_em_adh",
              entityId: "lib_adherent",
              cardinality: { min: "0", max: "n" },
            },
            {
              id: "ll_em_ex",
              entityId: "lib_exemplaire",
              cardinality: { min: "0", max: "n" },
            },
          ],
        },
      ],
    },
  };
}

export interface ProjectTemplateMeta {
  id: string;
  name: string;
  description: string;
  highlights: string[];
  create: () => ModelyaProject;
}

export const PROJECT_TEMPLATES: ProjectTemplateMeta[] = [
  {
    id: "ecommerce",
    name: "E-Commerce",
    description:
      "Boutique en ligne complète avec comptes particuliers/pro, commandes, produits et entrepôts.",
    highlights: ["Héritage XT", "Entité faible", "Réflexive", "N-N porteuse"],
    create: createEcommerceExampleProject,
  },
  {
    id: "university",
    name: "Université / IUT",
    description:
      "Gestion pédagogique avec étudiants, enseignants, modules, salles et emploi du temps.",
    highlights: ["Association ternaire", "N-N avec notes", "Clés métier"],
    create: createUniversityExampleProject,
  },
  {
    id: "library",
    name: "Bibliothèque & Emprunts",
    description:
      "Catalogue d'ouvrages, auteurs, exemplaires physiques et suivi des emprunts.",
    highlights: ["Entité faible", "N-N", "Emprunts datés"],
    create: createLibraryExampleProject,
  },
];

