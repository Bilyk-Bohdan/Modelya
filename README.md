# Modelya

[![Release v2.0.0](https://img.shields.io/badge/Download-Modelya%20v2.0.0-4F46E5?style=for-the-badge)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel%20(.dmg)-111318?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-64%20bits%20(.exe%20%2F%20.msi)-0284C7?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)
[![License: MIT](https://img.shields.io/badge/Licence-MIT-059669?style=for-the-badge)](LICENSE)

Application desktop **open-source (MIT)** pour **macOS et Windows** d'édition de schémas **Merise** (**MCD, MLD et génération SQL**) **sans aucune limite d'entités**. Alternative libre, légère et moderne à JMerise.

---

## Télécharger Modelya (v2.0.0)

Accédez directement à la dernière release prête à l'emploi (aucune installation technique requise) :

👉 **[Télécharger Modelya v2.0.0 (macOS & Windows)](https://github.com/Bilyk-Bohdan/Modelya/releases/latest)**

| Système | Fichier à télécharger | Installation |
| --- | --- | --- |
| **macOS (Apple Silicon M1/M2/M3/M4)** | `Modelya_2.0.0_aarch64.dmg` | Ouvrir le `.dmg` et glisser **Modelya** dans *Applications* |
| **macOS (Intel)** | `Modelya_2.0.0_x64.dmg` | Ouvrir le `.dmg` et glisser **Modelya** dans *Applications* |
| **Windows (64 bits)** | `Modelya_2.0.0_x64-setup.exe` (ou `.msi`) | Double-cliquer sur l'installateur `.exe` |

> **Premier lancement (application open-source non signée)** :
> - **macOS** : si Gatekeeper bloque l'ouverture, lancez `xattr -cr /Applications/Modelya.app` dans le Terminal, ou allez dans *Réglages Système → Confidentialité et sécurité → Ouvrir quand même*.
> - **Windows** : si Windows SmartScreen affiche un avertissement, cliquez sur **Informations complémentaires** → **Exécuter quand même**.

---

## Nouveautés & Fonctionnalités (v2.0.0)

### Éditeur MCD interactif — sans limite d'entités
- **Formalisme Merise complet** : entités, clés primaires simples et composites, attributs (`Clé primaire`, `Non nul`, `Unique`, `Auto-incrément`, valeur par défaut), associations binaires / **n-aires** / **réflexives** porteuses de propriétés, cardinalités standard (`0,1`, `1,1`, `0,n`, `1,n`) et personnalisées, **identifiants relatifs** (entités faibles), **héritage / spécialisation** (`Δ`, `X`, `T`, `XT`).
- **Connecteurs logiques inter-associations** : `XOR` (ou exclusif), `OR` (ou inclusif), `AND` (simultanéité), `EXCL` (exclusion mutuelle) et `⇒` (inclusion directionnelle), validés en direct et traduits automatiquement en contraintes SQL `CHECK (...)` (ou notes de triggers inter-tables).
- **Productivité & organisation** :
  - **Zones visuelles redimensionnables** avec déplacement groupé des entités contenues et **palette 6 couleurs** pour les entités et les zones.
  - **Édition inline au double-clic** directement sur le canvas (entités, attributs, associations, zones).
  - **Menu contextuel au clic droit** (création à l'emplacement exact, duplication, recentrage, suppression) + raccourci **duplication `⌘D` / `Ctrl+D`**.
  - **Barre d'actions flottante** sur l'élément sélectionné, **suivi automatique des associations**, **répartition multi-liens**, **anti-chevauchement**, traits **Orthogonaux / Droits**, **Auto-layout**, **Undo / Redo**, mini-map et recherche rapide `⌘K` / `Ctrl+K`.

### MLD synchronisé en temps réel (Schéma + Notation relationnelle textuelle)
- **Notation relationnelle textuelle automatique** (`client (id, nom, email)`, `commande (id, date_commande, #id_client)`) avec clés primaires soulignées, `#` sur les clés étrangères, copie en un clic et 3 modes d'affichage (**Mixte / Schéma / Texte**).
- Dérivation automatique complète (`1-N`, `1-1`, `N-N`, n-aires, entités faibles, réflexives, 3 stratégies d'héritage `Joined` / `Single Table` / `Table per Class`), renommage SQL personnalisé, conventions FK (`rôle/entité_id`, `entité_id`, `id_entité`), `ON DELETE` / `ON UPDATE` et index personnalisés.

### Génération SQL multi-dialectes & Exports directs
- **SQL** : **PostgreSQL**, **MySQL 8+ (InnoDB / utf8mb4)** et **SQLite 3** (contraintes `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `CHECK`, index, copie en un clic et export `.sql`).
- **Format ouvert `.modelya`** : JSON lisible et Git-friendly avec **ouverture directe au double-clic** depuis le Finder (macOS) ou l'Explorateur (Windows).
- **Exports directs sans popup** : **SVG vectoriel**, **PNG haute résolution (2x Retina)** et **Document PDF (`.pdf` A4)** généré directement en un clic.

### Expérience desktop native & Paramètres
- **Menu Paramètres** (`⌘,` / `Ctrl+,`) : thème **Clair / Sombre Graphite / Système**, **bilingue Français / Anglais**, **mode plein écran**, style des traits, dialecte SQL par défaut et **vérificateur de mises à jour intégré** (GitHub Releases).
- **Intégration native macOS** : barre de menus système tout en haut de l'écran (`Modelya → Réglages…`, `Fichier → Nouveau / Ouvrir / Enregistrer / Exporter`, `Affichage`, `Fenêtre`) pour une fenêtre épurée ; boutons accessibles directement dans l'application sur Windows.
- **Onglets multi-fichiers**, **autosave local** et **écran d'accueil** avec 3 modèles prêts à l'emploi (*E-Commerce*, *Université / IUT*, *Bibliothèque & Emprunts*).

---

## Raccourcis clavier

| Action | macOS | Windows / Linux |
| --- | --- | --- |
| Paramètres / Réglages | `⌘ ,` | `Ctrl + ,` |
| Recherche rapide | `⌘ K` | `Ctrl + K` |
| Dupliquer l'élément sélectionné | `⌘ D` | `Ctrl + D` |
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
