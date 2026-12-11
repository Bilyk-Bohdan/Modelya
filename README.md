# Modelya

[![Release v3.0.1](https://img.shields.io/badge/Download-Modelya%20v3.0.1-4F46E5?style=for-the-badge)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel%20(1%20commande)-111318?style=for-the-badge&logo=apple&logoColor=white)](#macos-apple-silicon--intel)
[![Windows](https://img.shields.io/badge/Windows-64%20bits%20(.exe%20%2F%20.zip)-0284C7?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![License: MIT](https://img.shields.io/badge/Licence-MIT-059669?style=for-the-badge)](LICENSE)

Application desktop **open-source (MIT)** pour **macOS et Windows** d'édition de schémas **Merise** (**MCD, MLD et génération SQL**) **sans aucune limite d'entités**. Alternative libre, légère et moderne à JMerise.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/mcd-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/mcd-light.png" />
    <img alt="Modelya — Éditeur Merise MCD, MLD & SQL" src="docs/screenshots/mcd-light.png" width="100%" />
  </picture>
</p>

---

## Aperçu de l'application

### Éditeur MCD — Thème clair & Thème sombre Graphite
| Thème clair | Thème sombre Graphite |
| --- | --- |
| ![Vue MCD — Thème clair](docs/screenshots/mcd-light.png) | ![Vue MCD — Thème sombre Graphite](docs/screenshots/mcd-dark.png) |

### MLD synchronisé (Schéma + MLD textuel éditable) & Génération SQL
| Vue MLD (Mixte : Schéma + Notation relationnelle) | Vue SQL (PostgreSQL, MySQL, SQLite) |
| --- | --- |
| ![Vue MLD — Schéma graphique et notation relationnelle textuelle](docs/screenshots/mld-view.png) | ![Vue SQL — Génération DDL PostgreSQL, MySQL et SQLite](docs/screenshots/sql-view.png) |

---

## Installer Modelya (v3.0.1)

### macOS (Apple Silicon & Intel)

Ouvrez le **Terminal** et collez cette commande unique (installe ou met à jour `Modelya.app` dans *Applications* sans avertissement Gatekeeper) :

```bash
curl -fsSL https://raw.githubusercontent.com/Bilyk-Bohdan/Modelya/main/install-macos.sh | sh
```

### Windows (64 bits)

👉 **[Télécharger Modelya v3.0.1 pour Windows](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)**

| Format | Fichier à télécharger | Utilisation |
| --- | --- | --- |
| **Installateur classique (`.exe`)** | `Modelya_3.0.1_x64-setup.exe` | Double-cliquer sur l'installateur `.exe` |
| **Archive portable (sans installation)** | `Modelya_3.0.1_windows-x64-portable.zip` | Décompresser l'archive et double-cliquer sur **`Modelya.exe`** |

> **Note Windows SmartScreen (application open-source non signée)** : si Windows affiche un avertissement, cliquez sur **Informations complémentaires** → **Exécuter quand même**.

---

## Nouveautés & Fonctionnalités (v3.0.0)

### Éditeur MCD interactif — sans limite d'entités
- **Formalisme Merise complet** : entités, clés primaires simples et composites, attributs (`Clé primaire`, `Non nul`, `Unique`, `Auto-incrément`, valeur par défaut), associations binaires / **n-aires** / **réflexives** porteuses de propriétés, cardinalités standard (`0,1`, `1,1`, `0,n`, `1,n`) et personnalisées, **identifiants relatifs** (entités faibles), **héritage / spécialisation** (`Δ`, `X`, `T`, `XT`).
- **Liaison rapide & cardinalités cliquables** :
  - Mode **Relier** en 2 clics (bouton dédié ou touche `L`) pour créer instantanément une association entre deux entités, ainsi que poignées de connexion visibles au survol.
  - **Cardinalités cliquables directement sur le canvas** (popover rapide `0,1`, `1,1`, `0,n`, `1,n`, personnalisée et identifiant relatif).
- **Alignement magnétique `⌘` / `Ctrl`** : maintenez `⌘` (macOS) ou `Ctrl` (Windows) pendant le déplacement d'une entité, association ou table pour aligner automatiquement les traits droits avec des lignes-guides.
- **Auto-layout intelligent** : détection des composantes connexes, minimisation des croisements de liens, espacement vertical adapté à la hauteur réelle des entités/tables et redimensionnement automatique des zones visuelles.
- **Connecteurs logiques inter-associations** : menu déroulant **`Connecteurs logiques ▾`** (`XOR`, `OR`, `AND`, `EXCL`, `⇒`), validés en direct et traduits automatiquement en contraintes SQL `CHECK (...)` (ou notes de triggers inter-tables).
- **Productivité & organisation** :
  - **Ajout rapide d'attributs** : bouton `+ Ajouter un attribut` en bas de la liste dans l'inspecteur avec focus et défilement automatiques.
  - **Zones visuelles redimensionnables** avec déplacement groupé des entités contenues et **palette 6 couleurs** pour les entités et les zones.
  - **Édition inline au double-clic** directement sur le canvas, **menu contextuel clic droit**, duplication `⌘D` / `Ctrl+D`, **Undo / Redo global** (`⌘Z` / `Ctrl+Z`) dans toutes les vues, mini-map et recherche rapide `⌘K` / `Ctrl+K`.

### MLD synchronisé en temps réel (Schéma + MLD textuel éditable)
- **MLD textuel bidirectionnel** : visualisez **et écrivez directement** votre MLD en notation relationnelle (`clients (id_client, nom, email)`, `commandes (id_commande, date_commande, #id_client)`) pour mettre à jour automatiquement le MCD, le schéma MLD et le SQL, avec 3 modes d'affichage (**Mixte / Schéma / Texte**).
- Dérivation automatique complète (`1-N`, `1-1`, `N-N`, n-aires, entités faibles, réflexives, 3 stratégies d'héritage `Joined` / `Single Table` / `Table per Class`), renommage SQL personnalisé, conventions FK (`rôle/entité_id`, `entité_id`, `id_entité`), `ON DELETE` / `ON UPDATE` et index personnalisés.

### Génération SQL multi-dialectes & Exports directs (dont JMerise)
- **SQL** : **PostgreSQL**, **MySQL 8+ (InnoDB / utf8mb4)** et **SQLite 3** (contraintes `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `CHECK`, index, copie en un clic et export `.sql`).
- **Export pour JMerise (`.sql`)** : génère un script MySQL directement importable dans JMerise via *Modélisation → MCD à partir d'un script MySQL*.
- **Format ouvert `.modelya`** : JSON lisible et Git-friendly avec **ouverture directe au double-clic** depuis le Finder (macOS) ou l'Explorateur (Windows).
- **Exports directs sans popup** : **SVG vectoriel**, **PNG haute résolution (2x Retina)** et **Document PDF (`.pdf` A4)** généré directement en un clic.

### Expérience desktop native & Paramètres
- **Menu Paramètres** (`⌘,` / `Ctrl+,`) : thème **Clair / Sombre Graphite / Système**, **interface trilingue Français / Anglais / Ukrainien (`Українська`)**, **mode plein écran**, style des traits, dialecte SQL par défaut et **vérificateur de mises à jour intégré** (GitHub Releases).
- **Intégration native macOS** : barre de menus système tout en haut de l'écran (`Modelya → Réglages…`, `Fichier → Nouveau / Ouvrir / Enregistrer / Exporter`, `Édition → Annuler / Rétablir`, `Affichage`, `Fenêtre`) pour une fenêtre épurée ; boutons accessibles directement dans l'application sur Windows.
- **Onglets multi-fichiers**, **autosave local** et **écran d'accueil** avec 3 modèles prêts à l'emploi (*E-Commerce*, *Université / IUT*, *Bibliothèque & Emprunts*).

---

## Raccourcis clavier

| Action | macOS | Windows / Linux |
| --- | --- | --- |
| Alignement magnétique (traits droits) | Maintenir `⌘` en déplaçant | Maintenir `Ctrl` en déplaçant |
| Mode Relier deux entités (2 clics) | `L` | `L` |
| Annuler / Rétablir (toutes vues) | `⌘ Z` / `⌘ ⇧ Z` | `Ctrl + Z` / `Ctrl + Y` |
| Paramètres / Réglages | `⌘ ,` | `Ctrl + ,` |
| Recherche rapide | `⌘ K` | `Ctrl + K` |
| Dupliquer l'élément sélectionné | `⌘ D` | `Ctrl + D` |
| Enregistrer / Enregistrer sous | `⌘ S` / `⌘ ⇧ S` | `Ctrl + S` / `Ctrl + Shift + S` |
| Ouvrir un fichier `.modelya` | `⌘ O` | `Ctrl + O` |
| Nouvel onglet | `⌘ N` | `Ctrl + N` |
| Supprimer l'élément sélectionné | `⌫` / `Suppr` | `Suppr` / `Backspace` |

---

## Stack technique

- **Desktop** : [Tauri v2](https://v2.tauri.app/) (Rust — installateurs légers et archives portables pour macOS Apple Silicon/Intel et Windows)
- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, [React Flow (`@xyflow/react`)](https://reactflow.dev/), Zustand
- **Tests** : Vitest & Testing Library

---

## Licence

Distribué sous licence [MIT](LICENSE).
