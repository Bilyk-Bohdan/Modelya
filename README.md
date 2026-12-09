# Modelya

[![Release v1.0.0](https://img.shields.io/badge/Download-Modelya%20v1.0.0-4F46E5?style=for-the-badge)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel%20(.dmg)-111318?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-64%20bits%20(.exe%20%2F%20.msi)-0284C7?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![License: MIT](https://img.shields.io/badge/Licence-MIT-059669?style=for-the-badge)](LICENSE)

Application desktop **open-source (MIT)** pour **macOS et Windows** d'édition de schémas **Merise** (**MCD, MLD et génération SQL**) **sans aucune limite d'entités**. Alternative libre, légère et moderne à JMerise.

---

## Télécharger Modelya (v1.0.0)

Accédez directement à la dernière release prête à l'emploi (aucune installation technique requise) :

👉 **[Télécharger Modelya v1.0.0 (macOS & Windows)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)**

| Système | Fichier à télécharger | Installation |
| --- | --- | --- |
| **macOS (Apple Silicon M1/M2/M3/M4)** | `Modelya_1.0.0_aarch64.dmg` | Ouvrir le `.dmg` et glisser **Modelya** dans *Applications* |
| **macOS (Intel)** | `Modelya_1.0.0_x64.dmg` | Ouvrir le `.dmg` et glisser **Modelya** dans *Applications* |
| **Windows (64 bits)** | `Modelya_1.0.0_x64-setup.exe` (ou `.msi`) | Double-cliquer sur l'installateur `.exe` |

> **Premier lancement (application open-source non signée)** :
> - **macOS** : faites un clic droit sur `Modelya.app` → **Ouvrir** (ou *Réglages Système → Confidentialité et sécurité → Ouvrir quand même*).
> - **Windows** : si Windows SmartScreen affiche un avertissement, cliquez sur **Informations complémentaires** → **Exécuter quand même**.

---

## Fonctionnalités (v1.0.0)

### Éditeur MCD interactif — sans limite d'entités
- **Formalisme Merise complet** : entités, clés primaires simples et composites, attributs (`Clé primaire`, `Non nul`, `Unique`, `Auto-incrément`, valeur par défaut), associations binaires / **n-aires** / **réflexives** porteuses de propriétés, cardinalités standard (`0,1`, `1,1`, `0,n`, `1,n`) et personnalisées, **identifiants relatifs** (entités faibles), **héritage / spécialisation** (`Δ`, `X`, `T`, `XT`).
- **Ergonomie moderne** :
  - **Menu contextuel directement sur l'entité ou l'association sélectionnée** : ajouter un attribut, relier à une entité ou créer un héritage en un clic.
  - **Suivi automatique des associations** au centre de leurs entités (avec déplacement manuel libre et bouton *Recentrer*).
  - **Répartition automatique multi-liens** sur les bords des blocs et **anti-chevauchement** intelligent entre entités, associations et cardinalités.
  - Choix du style de traits (**Orthogonaux arrondis** ou **Droits**), bords de connexion discrets au survol, **Auto-layout**, **Undo / Redo**, mini-map et recherche rapide `⌘K` / `Ctrl+K`.
- **Validation Merise en direct** : détection temps réel des erreurs (entité sans identifiant, doublons, cardinalités invalides, cycles d'héritage ou d'identifiants relatifs) avec centrage au clic.

### MLD synchronisé en temps réel
- Dérivation automatique complète depuis le MCD : relations `1-N`, `1-1` (`UNIQUE`), tables d'association `N-N` et n-aires, entités faibles (PK composite + `ON DELETE CASCADE`), associations réflexives et **3 stratégies d'héritage** (*Table par classe / Joined*, *Table unique / Single Table*, *Table par classe concrète*).
- Positions manuelles des tables MLD conservées indépendamment du MCD, renommage SQL personnalisé, conventions de nommage des clés étrangères (`rôle/entité_id`, `entité_id`, `id_entité`), `ON DELETE` / `ON UPDATE`, auto-indexation des FK et index personnalisés.

### Génération SQL multi-dialectes & Exports
- **SQL** : **PostgreSQL**, **MySQL 8+ (InnoDB / utf8mb4)** et **SQLite 3** (`PRAGMA foreign_keys = ON`, mapping des types, contraintes `PRIMARY KEY` / `FOREIGN KEY` / `UNIQUE`, index, copie en un clic et export `.sql`).
- **Format ouvert `.modelya`** : JSON lisible et Git-friendly (Ouvrir, Enregistrer, Enregistrer sous).
- **Exports de diagrammes complets** (MCD ou MLD, thème clair ou sombre, sans troncature) : **SVG vectoriel**, **PNG haute résolution (2x Retina)** et **PDF** imprimable.

### Espace de travail moderne
- **Thème Clair / Sombre (Graphite neutre) / Système** avec synchronisation de la barre de titre native macOS/Windows et anti-flash au démarrage.
- **Onglets multi-fichiers**, **autosave local** automatique et **écran d'accueil** avec 3 modèles Merise prêts à l'emploi (*E-Commerce*, *Université / IUT*, *Bibliothèque & Emprunts*).

---

## Raccourcis clavier

| Action | macOS | Windows / Linux |
| --- | --- | --- |
| Recherche rapide | `⌘ K` | `Ctrl + K` |
| Annuler / Rétablir | `⌘ Z` / `⌘ ⇧ Z` | `Ctrl + Z` / `Ctrl + Y` |
| Enregistrer / Enregistrer sous | `⌘ S` / `⌘ ⇧ S` | `Ctrl + S` / `Ctrl + Shift + S` |
| Ouvrir un fichier `.modelya` | `⌘ O` | `Ctrl + O` |
| Nouvel onglet | `⌘ N` | `Ctrl + N` |
| Supprimer l'élément sélectionné | `⌫` / `Suppr` | `Suppr` / `Backspace` |

---

## Stack technique

- **Desktop** : [Tauri v2](https://v2.tauri.app/) (Rust — installateurs légers pour macOS Apple Silicon/Intel et Windows)
- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, [React Flow (`@xyflow/react`)](https://reactflow.dev/), Zustand
- **Tests** : Vitest & Testing Library

---

## Licence

Distribué sous licence [MIT](LICENSE).
