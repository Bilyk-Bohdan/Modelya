# Modelya

Application desktop **open-source (MIT)** pour **macOS et Windows** d'édition de schémas **Merise** (**MCD, MLD et génération SQL**) **sans aucune limite d'entités**. Alternative libre, légère et moderne à JMerise.

---

## Téléchargement (v1.0.0 — macOS & Windows)

Téléchargez la dernière version directement depuis la page **[GitHub Releases](https://github.com/Bilyk-Bohdan/Modelya/releases)** :

- **macOS (Apple Silicon M1/M2/M3/M4 & Intel)** : installateur `.dmg` (`aarch64` / `x86_64`)
- **Windows (64 bits)** : installateur `.exe` (NSIS) ou `.msi`

Les binaires sont compilés et publiés automatiquement via GitHub Actions à chaque tag `v*` (branche de sauvegarde v1 : `release/v1.0`).

> **Note concernant les builds non signés** :
> - **macOS** : si Gatekeeper bloque la première ouverture, faites un clic droit sur `Modelya.app` → **Ouvrir**, ou exécutez `xattr -cr /Applications/Modelya.app`.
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
- **Format ouvert `.modelya`** : JSON lisible et Git-friendly (Ouvrir, Enregistrer, Enregistrer sous en mode Desktop Tauri ou Web).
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

## Développement local

### Prérequis
- [Node.js 22+](https://nodejs.org/) et [pnpm](https://pnpm.io/) (`pnpm env use --global 22` si besoin)
- [Rust (toolchain stable)](https://rustup.rs/) pour lancer ou compiler l'application desktop Tauri
- Sous Linux uniquement : `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `libssl-dev`

### Commandes

```bash
# Installer les dépendances frontend
pnpm install

# Lancer le frontend en mode développement (http://localhost:1420)
pnpm dev

# Lancer l'application desktop Tauri complète
pnpm tauri:dev

# Vérifier les types, le lint et exécuter les tests unitaires
pnpm typecheck
pnpm lint
pnpm test

# Compiler le bundle desktop de production (.dmg / .exe / .msi)
pnpm tauri:build
```

---

## Licence

Distribué sous licence [MIT](LICENSE).
