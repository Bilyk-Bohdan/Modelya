# Modelya

Application desktop **open-source (MIT)** pour **macOS et Windows** d'édition de schémas **Merise** (**MCD, MLD et génération SQL**) **sans aucune limite d'entités**. Alternative libre, légère et moderne à JMerise.

---

## Fonctionnalités prévues (v1)

- **Sans limite d'entités** : canvas React Flow optimisé (*viewport culling*, mini-map, recherche rapide `Ctrl/Cmd+K`, zones de regroupement, auto-layout).
- **Formalisme Merise complet (MCD)** : entités, clés primaires simples/composites, associations binaires / n-aires / réflexives porteuses de propriétés, cardinalités standard et personnalisées, identifiants relatifs (entités faibles), héritage / spécialisation (`X`, `T`, `XT`).
- **MLD synchronisé en temps réel** : le MCD reste la source de vérité ; les positions manuelles des tables MLD et options de transformation (héritage, nommage des clés étrangères, `ON DELETE`/`ON UPDATE`, index) sont conservées.
- **Export SQL multi-dialectes** : PostgreSQL, MySQL et SQLite.
- **Format ouvert `.modelya`** (JSON lisible et Git-friendly) + exports **PNG**, **SVG**, **PDF** et **SQL**.
- **Interface moderne** : thèmes clair et sombre, panneau inspecteur latéral, validation Merise en direct, écran d'accueil avec modèles d'exemple, onglets multi-fichiers et autosave.

---

## Stack technique

- **Desktop** : [Tauri v2](https://v2.tauri.app/) (Rust — installateurs légers ~10 Mo pour macOS Apple Silicon/Intel et Windows)
- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, [React Flow (`@xyflow/react`)](https://reactflow.dev/), Zustand
- **Tests** : Vitest & Testing Library

---

## Installation (macOS & Windows)

Les installateurs (`.dmg` pour macOS Apple Silicon / Intel et `.msi`/`.exe` pour Windows 64 bits) sont publiés automatiquement sur la page **GitHub Releases** à chaque tag `v*`.

> **Note concernant les builds non signés** :
> - **macOS** : si Gatekeeper empêche le premier lancement, faites un clic droit sur `Modelya.app` → **Ouvrir**, ou exécutez `xattr -cr /Applications/Modelya.app`.
> - **Windows** : si Windows SmartScreen affiche un avertissement, cliquez sur **Informations complémentaires** → **Exécuter quand même**.

---

## Développement local

### Prérequis
- [Node.js 22+](https://nodejs.org/) et [pnpm](https://pnpm.io/)
- [Rust (toolchain stable)](https://rustup.rs/) pour lancer ou compiler l'application desktop Tauri
- Sous Linux uniquement : `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `libssl-dev`

### Commandes

```bash
# Installer les dépendances frontend
pnpm install

# Lancer le frontend en mode développement (navigateur)
pnpm dev

# Lancer l'application desktop Tauri complète
pnpm tauri:dev

# Vérifier les types, le lint et exécuter les tests unitaires
pnpm typecheck
pnpm lint
pnpm test

# Compiler le bundle desktop de production
pnpm tauri:build
```

---

## Licence

Distribué sous licence [MIT](LICENSE).
