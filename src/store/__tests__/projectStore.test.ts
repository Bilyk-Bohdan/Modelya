import { beforeEach, describe, expect, it } from "vitest";
import { createEmptyProject } from "@/core";
import {
  AUTOSAVE_STORAGE_KEY,
  persistWorkspaceNow,
  useProjectStore,
} from "@/store/projectStore";

describe("projectStore (CRUD MCD, connexions, undo/redo, multi-onglets, autosave)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    const initialProject = createEmptyProject("Test");
    useProjectStore.setState({
      tabs: [
        {
          tabId: "tab_test_1",
          project: initialProject,
          filePath: null,
          isDirty: false,
          past: [],
          future: [],
          selection: null,
          selectedMldTableId: null,
        },
      ],
      activeTabId: "tab_test_1",
      showWelcome: false,
      lastAutosavedAt: null,
      project: initialProject,
      filePath: null,
      isDirty: false,
      sqlDialect: "postgresql",
      quoteAllIdentifiers: false,
      selection: null,
      selectedMldTableId: null,
      past: [],
      future: [],
    });
  });

  it("crée, modifie, réordonne et supprime entités et attributs avec undo/redo", () => {
    const store = useProjectStore.getState();
    const id = store.addEntity({ x: 100, y: 100 });

    let state = useProjectStore.getState();
    expect(state.project.mcd.entities).toHaveLength(1);
    expect(state.selection).toEqual({ kind: "entity", id });

    state.updateEntity(id, { name: "Facture" });
    state.addAttribute("entity", id, { name: "montant", type: "DECIMAL" });

    state = useProjectStore.getState();
    const entity = state.project.mcd.entities[0];
    expect(entity.name).toBe("Facture");
    expect(entity.attributes).toHaveLength(2);

    // Undo annule l'ajout d'attribut
    state.undo();
    expect(useProjectStore.getState().project.mcd.entities[0].attributes).toHaveLength(1);

    // Redo rétablit l'attribut
    useProjectStore.getState().redo();
    expect(useProjectStore.getState().project.mcd.entities[0].attributes).toHaveLength(2);

    // Suppression de l'entité réinitialise la sélection
    useProjectStore.getState().setSelection({ kind: "entity", id });
    useProjectStore.getState().deleteEntity(id);
    expect(useProjectStore.getState().project.mcd.entities).toHaveLength(0);
    expect(useProjectStore.getState().selection).toBeNull();
  });

  it("crée automatiquement une association binaire lors d'une connexion Entité <-> Entité", () => {
    const e1 = useProjectStore.getState().addEntity({ x: 0, y: 0 });
    const e2 = useProjectStore.getState().addEntity({ x: 400, y: 0 });

    useProjectStore
      .getState()
      .connectCanvasNodes(`entity:${e1}`, `entity:${e2}`);

    const state = useProjectStore.getState();
    expect(state.project.mcd.associations).toHaveLength(1);
    const assoc = state.project.mcd.associations[0];
    expect(assoc.links).toHaveLength(2);
    expect(assoc.links.map((l) => l.entityId)).toEqual([e1, e2]);
    expect(state.selection).toEqual({ kind: "association", id: assoc.id });

    // Supprimer e2 nettoie aussi la patte dans l'association
    state.deleteEntity(e2);
    expect(useProjectStore.getState().project.mcd.associations[0].links).toHaveLength(1);
  });

  it("fait suivre automatiquement une association entre ses entités, puis respecte un déplacement manuel jusqu'au recentrage", () => {
    const e1 = useProjectStore.getState().addEntity({ x: 0, y: 0 });
    const e2 = useProjectStore.getState().addEntity({ x: 500, y: 0 });
    useProjectStore
      .getState()
      .connectCanvasNodes(`entity:${e1}`, `entity:${e2}`);

    const assocBefore = useProjectStore.getState().project.mcd.associations[0];
    const initialX = assocBefore.position.x;

    // Déplacer e2 vers la droite fait suivre automatiquement l'association
    useProjectStore
      .getState()
      .moveNodePosition("entity", e2, { x: 900, y: 0 }, false);
    const assocAfterAuto = useProjectStore.getState().project.mcd.associations[0];
    expect(assocAfterAuto.position.x).toBeGreaterThan(initialX);
    expect(assocAfterAuto.manualPosition).toBe(false);

    // Déplacer l'association à la main l'épingle en position manuelle
    useProjectStore
      .getState()
      .moveNodePosition("association", assocBefore.id, { x: 420, y: 260 }, false);
    expect(
      useProjectStore.getState().project.mcd.associations[0].manualPosition,
    ).toBe(true);

    // Déplacer e2 ne bouge plus l'association épinglée
    useProjectStore
      .getState()
      .moveNodePosition("entity", e2, { x: 1100, y: 0 }, false);
    expect(
      useProjectStore.getState().project.mcd.associations[0].position,
    ).toEqual({ x: 420, y: 260 });

    // Recentrer réactive le suivi automatique
    useProjectStore.getState().resetAssociationPosition(assocBefore.id);
    const assocReset = useProjectStore.getState().project.mcd.associations[0];
    expect(assocReset.manualPosition).toBe(false);
    expect(assocReset.position.y).not.toBe(260);
  });

  it("gère les héritages et l'auto-layout sans perdre d'éléments", () => {
    const parentId = useProjectStore.getState().addEntity({ x: 500, y: 500 });
    const childId = useProjectStore.getState().addEntity({ x: 10, y: 10 });
    const inhId = useProjectStore.getState().addInheritance({ x: 0, y: 0 });

    useProjectStore
      .getState()
      .updateInheritance(inhId, { parentEntityId: parentId });
    useProjectStore.getState().toggleInheritanceChild(inhId, childId);

    useProjectStore.getState().autoLayoutMcd();
    const { entities } = useProjectStore.getState().project.mcd;
    const parent = entities.find((e) => e.id === parentId)!;
    const child = entities.find((e) => e.id === childId)!;
    // Le parent doit être positionné au-dessus de son enfant
    expect(parent.position.y).toBeLessThan(child.position.y);
  });

  it("persiste les positions manuelles MLD, le renommage de table et les index personnalisés", () => {
    const e1 = useProjectStore.getState().addEntity({ x: 10, y: 10 });
    const store = useProjectStore.getState();

    store.setMldTablePosition(e1, { x: 420, y: 310 });
    store.updateMldTableOverride(e1, { tableName: "custom_orders" });
    store.addMldCustomIndex(e1, {
      name: "idx_custom_orders_id",
      columns: ["id"],
      isUnique: true,
    });

    const override = useProjectStore.getState().project.mldOptions.tableOverrides[e1];
    expect(override.position).toEqual({ x: 420, y: 310 });
    expect(override.tableName).toBe("custom_orders");
    expect(override.indexes).toHaveLength(1);

    // Supprimer l'index et réinitialiser la position conserve le nom personnalisé
    useProjectStore.getState().deleteMldCustomIndex(e1, "idx_custom_orders_id");
    useProjectStore.getState().resetMldPositions();
    const afterReset =
      useProjectStore.getState().project.mldOptions.tableOverrides[e1];
    expect(afterReset.position).toBeUndefined();
    expect(afterReset.tableName).toBe("custom_orders");
    expect(afterReset.indexes).toEqual([]);
  });

  it("gère les onglets multi-fichiers, l'état dirty, la fermeture du dernier onglet et l'autosave", () => {
    const firstTabId = useProjectStore.getState().activeTabId;
    useProjectStore.getState().addEntity({ x: 50, y: 50 });
    expect(useProjectStore.getState().isDirty).toBe(true);

    const secondTabId = useProjectStore.getState().createNewTab("Second");
    expect(useProjectStore.getState().tabs).toHaveLength(2);
    expect(useProjectStore.getState().project.name).toBe("Second");
    expect(useProjectStore.getState().project.mcd.entities).toHaveLength(0);

    // Retour sur le premier onglet -> son entité et son état dirty sont préservés
    useProjectStore.getState().switchTab(firstTabId);
    expect(useProjectStore.getState().project.mcd.entities).toHaveLength(1);
    expect(useProjectStore.getState().isDirty).toBe(true);

    // Sauvegarde -> dirty repasse à false et filePath est enregistré
    useProjectStore.getState().markActiveTabSaved("/tmp/test.modelya");
    expect(useProjectStore.getState().isDirty).toBe(false);
    expect(useProjectStore.getState().filePath).toBe("/tmp/test.modelya");

    // Autosave persiste bien dans localStorage
    const snap = useProjectStore.getState();
    persistWorkspaceNow(snap.tabs, snap.activeTabId);
    expect(window.localStorage.getItem(AUTOSAVE_STORAGE_KEY)).toContain(
      "Second",
    );

    // Fermer les deux onglets ouvre l'écran d'accueil
    useProjectStore.getState().closeTab(secondTabId);
    useProjectStore.getState().closeTab(firstTabId);
    expect(useProjectStore.getState().showWelcome).toBe(true);
  });

  it("gère les contraintes logiques, les zones visuelles (déplacement groupé) et la duplication", () => {
    const e1 = useProjectStore.getState().addEntity({ x: 60, y: 60 });
    const e2 = useProjectStore.getState().addEntity({ x: 320, y: 60 });
    const a1 = useProjectStore.getState().addAssociation({ x: 200, y: 120 });
    const a2 = useProjectStore.getState().addAssociation({ x: 200, y: 220 });

    // Contrainte logique + connexion par poignées + nettoyage lors de suppression d'association
    const cstId = useProjectStore
      .getState()
      .addConstraint({ x: 200, y: 170 }, "XOR");
    useProjectStore
      .getState()
      .connectCanvasNodes(`constraint:${cstId}`, `association:${a1}`);
    useProjectStore
      .getState()
      .connectCanvasNodes(`association:${a2}`, `constraint:${cstId}`);

    expect(
      useProjectStore.getState().project.mcd.constraints?.[0].associationIds,
    ).toEqual([a2, a1]);

    // Duplication d'entité
    useProjectStore.getState().setSelection({ kind: "entity", id: e1 });
    useProjectStore.getState().duplicateSelection();
    expect(useProjectStore.getState().project.mcd.entities).toHaveLength(3);
    expect(useProjectStore.getState().project.mcd.entities[2].name).toContain(
      "(copie)",
    );

    // Zone visuelle englobant e1 et e2 : déplacer la zone translate les entités dedans
    const grpId = useProjectStore.getState().addGroup({ x: 0, y: 0 });
    useProjectStore
      .getState()
      .resizeGroup(grpId, { x: 0, y: 0 }, 600, 300, true);
    const e2Before = useProjectStore
      .getState()
      .project.mcd.entities.find((e) => e.id === e2)!.position;

    useProjectStore
      .getState()
      .moveNodePosition("group", grpId, { x: 100, y: 50 }, true);

    const e2After = useProjectStore
      .getState()
      .project.mcd.entities.find((e) => e.id === e2)!.position;
    expect(e2After).toEqual({ x: e2Before.x + 100, y: e2Before.y + 50 });

    // Supprimer une association la retire proprement de la contrainte
    useProjectStore.getState().deleteAssociation(a1);
    expect(
      useProjectStore.getState().project.mcd.constraints?.[0].associationIds,
    ).toEqual([a2]);
  });
});
