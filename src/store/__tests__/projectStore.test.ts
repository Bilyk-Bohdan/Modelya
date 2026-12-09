import { beforeEach, describe, expect, it } from "vitest";
import { createEmptyProject } from "@/core";
import { useProjectStore } from "@/store/projectStore";

describe("projectStore (CRUD MCD, connexions, undo/redo, auto-layout)", () => {
  beforeEach(() => {
    useProjectStore.setState({
      project: createEmptyProject("Test"),
      sqlDialect: "postgresql",
      quoteAllIdentifiers: false,
      selection: null,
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
});
