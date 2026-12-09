import { create } from "zustand";
import {
  computeMcdAutoLayout,
  computeMldAutoLayout,
  createEcommerceExampleProject,
  createEmptyProject,
  transformMcdToMld,
  type Cardinality,
  type McdAssociation,
  type McdAssociationLink,
  type McdAttribute,
  type McdEntity,
  type McdInheritance,
  type McdModel,
  type MldIndexSpec,
  type MldOptions,
  type MldTableOverride,
  type ModelyaProject,
  type Position,
  type SqlDialect,
} from "@/core";

export type SelectionTargetKind = "entity" | "association" | "inheritance";

export interface EditorSelection {
  kind: SelectionTargetKind;
  id: string;
}

const MAX_HISTORY = 50;

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function cloneMcd(mcd: McdModel): McdModel {
  return structuredClone(mcd);
}

interface ProjectState {
  project: ModelyaProject;
  sqlDialect: SqlDialect;
  quoteAllIdentifiers: boolean;
  selection: EditorSelection | null;
  selectedMldTableId: string | null;
  past: McdModel[];
  future: McdModel[];

  // View / SQL options
  setSqlDialect: (dialect: SqlDialect) => void;
  setQuoteAllIdentifiers: (quote: boolean) => void;
  updateMldOptions: (patch: Partial<MldOptions>) => void;
  setProjectName: (name: string) => void;

  // MLD visual & override controls
  setSelectedMldTableId: (tableId: string | null) => void;
  setMldTablePosition: (sourceId: string, position: Position) => void;
  updateMldTableOverride: (
    sourceId: string,
    patch: Partial<MldTableOverride>,
  ) => void;
  addMldCustomIndex: (sourceId: string, index: MldIndexSpec) => void;
  deleteMldCustomIndex: (sourceId: string, indexName: string) => void;
  autoLayoutMld: () => void;
  resetMldPositions: () => void;

  // Project lifecycle
  loadExampleProject: () => void;
  loadEmptyProject: () => void;
  setProject: (project: ModelyaProject) => void;

  // Selection
  setSelection: (selection: EditorSelection | null) => void;
  deleteSelection: () => void;

  // History
  undo: () => void;
  redo: () => void;
  recordHistorySnapshot: () => void;

  // Entities
  addEntity: (position?: Position) => string;
  updateEntity: (id: string, patch: Partial<Omit<McdEntity, "id">>) => void;
  deleteEntity: (id: string) => void;

  // Attributes (Entity or Association)
  addAttribute: (
    ownerKind: "entity" | "association",
    ownerId: string,
    partial?: Partial<McdAttribute>,
  ) => void;
  updateAttribute: (
    ownerKind: "entity" | "association",
    ownerId: string,
    attrId: string,
    patch: Partial<Omit<McdAttribute, "id">>,
  ) => void;
  deleteAttribute: (
    ownerKind: "entity" | "association",
    ownerId: string,
    attrId: string,
  ) => void;
  moveAttribute: (
    ownerKind: "entity" | "association",
    ownerId: string,
    attrId: string,
    direction: "up" | "down",
  ) => void;

  // Associations
  addAssociation: (position?: Position) => string;
  updateAssociation: (
    id: string,
    patch: Partial<Omit<McdAssociation, "id">>,
  ) => void;
  deleteAssociation: (id: string) => void;
  addAssociationLink: (
    assocId: string,
    entityId: string,
    cardinality?: Cardinality,
  ) => void;
  updateAssociationLink: (
    assocId: string,
    linkId: string,
    patch: Partial<Omit<McdAssociationLink, "id">>,
  ) => void;
  deleteAssociationLink: (assocId: string, linkId: string) => void;

  // Inheritances
  addInheritance: (position?: Position) => string;
  updateInheritance: (
    id: string,
    patch: Partial<Omit<McdInheritance, "id">>,
  ) => void;
  toggleInheritanceChild: (inhId: string, entityId: string) => void;
  deleteInheritance: (id: string) => void;

  // Canvas interactions
  moveNodePosition: (
    kind: SelectionTargetKind,
    id: string,
    position: Position,
    commitHistory?: boolean,
  ) => void;
  connectCanvasNodes: (sourceNodeId: string, targetNodeId: string) => void;
  autoLayoutMcd: () => void;
}

function commitMcdMutation(
  state: ProjectState,
  updater: (mcd: McdModel) => McdModel,
  options?: { nextSelection?: EditorSelection | null; skipHistory?: boolean },
): Partial<ProjectState> {
  const nextMcd = updater(state.project.mcd);
  const past = options?.skipHistory
    ? state.past
    : [...state.past.slice(-(MAX_HISTORY - 1)), cloneMcd(state.project.mcd)];

  return {
    project: {
      ...state.project,
      updatedAt: new Date().toISOString(),
      mcd: nextMcd,
    },
    past,
    future: options?.skipHistory ? state.future : [],
    ...(options && "nextSelection" in options
      ? { selection: options.nextSelection }
      : {}),
  };
}

function parseCanvasNodeId(
  nodeId: string,
): { kind: SelectionTargetKind; id: string } | null {
  if (nodeId.startsWith("entity:")) {
    return { kind: "entity", id: nodeId.slice("entity:".length) };
  }
  if (nodeId.startsWith("association:")) {
    return { kind: "association", id: nodeId.slice("association:".length) };
  }
  if (nodeId.startsWith("inheritance:")) {
    return { kind: "inheritance", id: nodeId.slice("inheritance:".length) };
  }
  return null;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: createEcommerceExampleProject(),
  sqlDialect: "postgresql",
  quoteAllIdentifiers: false,
  selection: null,
  selectedMldTableId: null,
  past: [],
  future: [],

  setSqlDialect: (sqlDialect) => set({ sqlDialect }),
  setQuoteAllIdentifiers: (quoteAllIdentifiers) => set({ quoteAllIdentifiers }),

  setSelectedMldTableId: (selectedMldTableId) => set({ selectedMldTableId }),

  setMldTablePosition: (sourceId, position) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId] ?? {};
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: {
              ...state.project.mldOptions.tableOverrides,
              [sourceId]: {
                ...current,
                position,
              },
            },
          },
        },
      };
    }),

  updateMldTableOverride: (sourceId, patch) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId] ?? {};
      const nextOverride: MldTableOverride = {
        ...current,
        ...patch,
      };
      if (!nextOverride.tableName?.trim()) {
        delete nextOverride.tableName;
      }
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: {
              ...state.project.mldOptions.tableOverrides,
              [sourceId]: nextOverride,
            },
          },
        },
      };
    }),

  addMldCustomIndex: (sourceId, index) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId] ?? {};
      const existing = current.indexes ?? [];
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: {
              ...state.project.mldOptions.tableOverrides,
              [sourceId]: {
                ...current,
                indexes: [...existing, index],
              },
            },
          },
        },
      };
    }),

  deleteMldCustomIndex: (sourceId, indexName) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId];
      if (!current?.indexes) return state;
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: {
              ...state.project.mldOptions.tableOverrides,
              [sourceId]: {
                ...current,
                indexes: current.indexes.filter((idx) => idx.name !== indexName),
              },
            },
          },
        },
      };
    }),

  autoLayoutMld: () =>
    set((state) => {
      const mld = transformMcdToMld(
        state.project.mcd,
        state.project.mldOptions,
      );
      const positions = computeMldAutoLayout(mld);
      const nextOverrides = { ...state.project.mldOptions.tableOverrides };
      for (const [sourceId, position] of Object.entries(positions)) {
        nextOverrides[sourceId] = {
          ...(nextOverrides[sourceId] ?? {}),
          position,
        };
      }
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: nextOverrides,
          },
        },
      };
    }),

  resetMldPositions: () =>
    set((state) => {
      const nextOverrides: Record<string, MldTableOverride> = {};
      for (const [sourceId, override] of Object.entries(
        state.project.mldOptions.tableOverrides,
      )) {
        const rest = { ...override };
        delete rest.position;
        if (rest.tableName || (rest.indexes && rest.indexes.length > 0)) {
          nextOverrides[sourceId] = rest;
        }
      }
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: nextOverrides,
          },
        },
      };
    }),

  updateMldOptions: (patch) =>
    set((state) => ({
      project: {
        ...state.project,
        updatedAt: new Date().toISOString(),
        mldOptions: {
          ...state.project.mldOptions,
          ...patch,
        },
      },
    })),

  setProjectName: (name) =>
    set((state) => ({
      project: {
        ...state.project,
        name,
        updatedAt: new Date().toISOString(),
      },
    })),

  loadExampleProject: () =>
    set({
      project: createEcommerceExampleProject(),
      selection: null,
      selectedMldTableId: null,
      past: [],
      future: [],
    }),

  loadEmptyProject: () =>
    set({
      project: createEmptyProject(),
      selection: null,
      selectedMldTableId: null,
      past: [],
      future: [],
    }),

  setProject: (project) =>
    set({
      project,
      selection: null,
      selectedMldTableId: null,
      past: [],
      future: [],
    }),

  setSelection: (selection) => set({ selection }),

  deleteSelection: () => {
    const { selection, deleteEntity, deleteAssociation, deleteInheritance } =
      get();
    if (!selection) return;
    if (selection.kind === "entity") deleteEntity(selection.id);
    else if (selection.kind === "association") deleteAssociation(selection.id);
    else if (selection.kind === "inheritance") deleteInheritance(selection.id);
  },

  recordHistorySnapshot: () =>
    set((state) => ({
      past: [
        ...state.past.slice(-(MAX_HISTORY - 1)),
        cloneMcd(state.project.mcd),
      ],
      future: [],
    })),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mcd: previous,
        },
        past: state.past.slice(0, -1),
        future: [cloneMcd(state.project.mcd), ...state.future].slice(
          0,
          MAX_HISTORY,
        ),
        selection: null,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mcd: next,
        },
        past: [...state.past, cloneMcd(state.project.mcd)].slice(-MAX_HISTORY),
        future: state.future.slice(1),
        selection: null,
      };
    }),

  addEntity: (position) => {
    const id = makeId("ent");
    set((state) => {
      const count = state.project.mcd.entities.length + 1;
      const defaultPos: Position = position ?? {
        x: 120 + ((count - 1) % 4) * 260,
        y: 120 + Math.floor((count - 1) / 4) * 200,
      };
      const newEntity: McdEntity = {
        id,
        name: `Entite${count}`,
        position: defaultPos,
        attributes: [
          {
            id: makeId("attr"),
            name: "id",
            type: "INT",
            isPrimaryKey: true,
            isAutoIncrement: true,
            isNullable: false,
          },
        ],
      };
      return commitMcdMutation(
        state,
        (mcd) => ({
          ...mcd,
          entities: [...mcd.entities, newEntity],
        }),
        { nextSelection: { kind: "entity", id } },
      );
    });
    return id;
  },

  updateEntity: (id, patch) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        entities: mcd.entities.map((e) =>
          e.id === id ? { ...e, ...patch } : e,
        ),
      })),
    ),

  deleteEntity: (id) =>
    set((state) =>
      commitMcdMutation(
        state,
        (mcd) => ({
          ...mcd,
          entities: mcd.entities.filter((e) => e.id !== id),
          associations: mcd.associations.map((assoc) => ({
            ...assoc,
            links: assoc.links.filter((l) => l.entityId !== id),
          })),
          inheritances: mcd.inheritances
            .filter((inh) => inh.parentEntityId !== id)
            .map((inh) => ({
              ...inh,
              childEntityIds: inh.childEntityIds.filter((c) => c !== id),
            })),
        }),
        {
          nextSelection:
            state.selection?.kind === "entity" && state.selection.id === id
              ? null
              : state.selection,
        },
      ),
    ),

  addAttribute: (ownerKind, ownerId, partial) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => {
        const makeAttr = (existingCount: number): McdAttribute => ({
          id: makeId("attr"),
          name: `attribut${existingCount + 1}`,
          type: "VARCHAR",
          length: 100,
          isPrimaryKey: false,
          isNullable: false,
          ...partial,
        });

        if (ownerKind === "entity") {
          return {
            ...mcd,
            entities: mcd.entities.map((e) =>
              e.id === ownerId
                ? { ...e, attributes: [...e.attributes, makeAttr(e.attributes.length)] }
                : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId
              ? { ...a, attributes: [...a.attributes, makeAttr(a.attributes.length)] }
              : a,
          ),
        };
      }),
    ),

  updateAttribute: (ownerKind, ownerId, attrId, patch) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => {
        const patchList = (attrs: McdAttribute[]) =>
          attrs.map((a) => {
            if (a.id !== attrId) return a;
            const next = { ...a, ...patch };
            if (next.isPrimaryKey) {
              next.isNullable = false;
            }
            return next;
          });

        if (ownerKind === "entity") {
          return {
            ...mcd,
            entities: mcd.entities.map((e) =>
              e.id === ownerId ? { ...e, attributes: patchList(e.attributes) } : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId ? { ...a, attributes: patchList(a.attributes) } : a,
          ),
        };
      }),
    ),

  deleteAttribute: (ownerKind, ownerId, attrId) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => {
        if (ownerKind === "entity") {
          return {
            ...mcd,
            entities: mcd.entities.map((e) =>
              e.id === ownerId
                ? { ...e, attributes: e.attributes.filter((a) => a.id !== attrId) }
                : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId
              ? { ...a, attributes: a.attributes.filter((x) => x.id !== attrId) }
              : a,
          ),
        };
      }),
    ),

  moveAttribute: (ownerKind, ownerId, attrId, direction) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => {
        const reorder = (attrs: McdAttribute[]) => {
          const index = attrs.findIndex((a) => a.id === attrId);
          if (index === -1) return attrs;
          const targetIndex = direction === "up" ? index - 1 : index + 1;
          if (targetIndex < 0 || targetIndex >= attrs.length) return attrs;
          const copy = [...attrs];
          const [item] = copy.splice(index, 1);
          copy.splice(targetIndex, 0, item);
          return copy;
        };

        if (ownerKind === "entity") {
          return {
            ...mcd,
            entities: mcd.entities.map((e) =>
              e.id === ownerId ? { ...e, attributes: reorder(e.attributes) } : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId ? { ...a, attributes: reorder(a.attributes) } : a,
          ),
        };
      }),
    ),

  addAssociation: (position) => {
    const id = makeId("assoc");
    set((state) => {
      const count = state.project.mcd.associations.length + 1;
      const defaultPos: Position = position ?? {
        x: 240 + ((count - 1) % 4) * 200,
        y: 200 + Math.floor((count - 1) / 4) * 160,
      };
      const newAssoc: McdAssociation = {
        id,
        name: `Association${count}`,
        position: defaultPos,
        links: [],
        attributes: [],
      };
      return commitMcdMutation(
        state,
        (mcd) => ({
          ...mcd,
          associations: [...mcd.associations, newAssoc],
        }),
        { nextSelection: { kind: "association", id } },
      );
    });
    return id;
  },

  updateAssociation: (id, patch) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        associations: mcd.associations.map((a) =>
          a.id === id ? { ...a, ...patch } : a,
        ),
      })),
    ),

  deleteAssociation: (id) =>
    set((state) =>
      commitMcdMutation(
        state,
        (mcd) => ({
          ...mcd,
          associations: mcd.associations.filter((a) => a.id !== id),
        }),
        {
          nextSelection:
            state.selection?.kind === "association" && state.selection.id === id
              ? null
              : state.selection,
        },
      ),
    ),

  addAssociationLink: (assocId, entityId, cardinality) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        associations: mcd.associations.map((a) => {
          if (a.id !== assocId) return a;
          const defaultCard: Cardinality =
            cardinality ??
            (a.links.length === 0
              ? { min: "0", max: "n" }
              : { min: "1", max: "1" });
          const link: McdAssociationLink = {
            id: makeId("lnk"),
            entityId,
            cardinality: defaultCard,
          };
          return { ...a, links: [...a.links, link] };
        }),
      })),
    ),

  updateAssociationLink: (assocId, linkId, patch) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        associations: mcd.associations.map((a) => {
          if (a.id !== assocId) return a;
          return {
            ...a,
            links: a.links.map((l) => (l.id === linkId ? { ...l, ...patch } : l)),
          };
        }),
      })),
    ),

  deleteAssociationLink: (assocId, linkId) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        associations: mcd.associations.map((a) =>
          a.id === assocId
            ? { ...a, links: a.links.filter((l) => l.id !== linkId) }
            : a,
        ),
      })),
    ),

  addInheritance: (position) => {
    const id = makeId("inh");
    set((state) => {
      const entities = state.project.mcd.entities;
      const parentEntityId =
        state.selection?.kind === "entity"
          ? state.selection.id
          : (entities[0]?.id ?? "");
      const defaultPos: Position = position ?? {
        x: 260,
        y: 180 + state.project.mcd.inheritances.length * 100,
      };
      const newInh: McdInheritance = {
        id,
        parentEntityId,
        childEntityIds: [],
        constraint: "XT",
        position: defaultPos,
      };
      return commitMcdMutation(
        state,
        (mcd) => ({
          ...mcd,
          inheritances: [...mcd.inheritances, newInh],
        }),
        { nextSelection: { kind: "inheritance", id } },
      );
    });
    return id;
  },

  updateInheritance: (id, patch) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        inheritances: mcd.inheritances.map((inh) =>
          inh.id === id ? { ...inh, ...patch } : inh,
        ),
      })),
    ),

  toggleInheritanceChild: (inhId, entityId) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        inheritances: mcd.inheritances.map((inh) => {
          if (inh.id !== inhId || inh.parentEntityId === entityId) return inh;
          const exists = inh.childEntityIds.includes(entityId);
          return {
            ...inh,
            childEntityIds: exists
              ? inh.childEntityIds.filter((c) => c !== entityId)
              : [...inh.childEntityIds, entityId],
          };
        }),
      })),
    ),

  deleteInheritance: (id) =>
    set((state) =>
      commitMcdMutation(
        state,
        (mcd) => ({
          ...mcd,
          inheritances: mcd.inheritances.filter((inh) => inh.id !== id),
        }),
        {
          nextSelection:
            state.selection?.kind === "inheritance" && state.selection.id === id
              ? null
              : state.selection,
        },
      ),
    ),

  moveNodePosition: (kind, id, position, commitHistory = false) =>
    set((state) =>
      commitMcdMutation(
        state,
        (mcd) => {
          if (kind === "entity") {
            return {
              ...mcd,
              entities: mcd.entities.map((e) =>
                e.id === id ? { ...e, position } : e,
              ),
            };
          }
          if (kind === "association") {
            return {
              ...mcd,
              associations: mcd.associations.map((a) =>
                a.id === id ? { ...a, position } : a,
              ),
            };
          }
          return {
            ...mcd,
            inheritances: mcd.inheritances.map((inh) =>
              inh.id === id ? { ...inh, position } : inh,
            ),
          };
        },
        { skipHistory: !commitHistory },
      ),
    ),

  connectCanvasNodes: (sourceNodeId, targetNodeId) => {
    const source = parseCanvasNodeId(sourceNodeId);
    const target = parseCanvasNodeId(targetNodeId);
    if (!source || !target) return;

    // Entity <-> Association: add a link on the association
    if (source.kind === "entity" && target.kind === "association") {
      get().addAssociationLink(target.id, source.id);
      set({ selection: { kind: "association", id: target.id } });
      return;
    }
    if (source.kind === "association" && target.kind === "entity") {
      get().addAssociationLink(source.id, target.id);
      set({ selection: { kind: "association", id: source.id } });
      return;
    }

    // Entity <-> Entity: automatically create a binary association between them!
    if (source.kind === "entity" && target.kind === "entity") {
      set((state) => {
        const entA = state.project.mcd.entities.find((e) => e.id === source.id);
        const entB = state.project.mcd.entities.find((e) => e.id === target.id);
        if (!entA || !entB) return state;

        const assocId = makeId("assoc");
        const count = state.project.mcd.associations.length + 1;
        const pos: Position =
          entA.id === entB.id
            ? { x: entA.position.x + 250, y: entA.position.y + 20 }
            : {
                x: Math.round((entA.position.x + entB.position.x) / 2 + 20),
                y: Math.round((entA.position.y + entB.position.y) / 2 + 20),
              };

        const newAssoc: McdAssociation = {
          id: assocId,
          name: `Assoc${count}`,
          position: pos,
          attributes: [],
          links: [
            {
              id: makeId("lnk"),
              entityId: entA.id,
              cardinality: { min: "0", max: "n" },
              ...(entA.id === entB.id ? { role: "parent" } : {}),
            },
            {
              id: makeId("lnk"),
              entityId: entB.id,
              cardinality:
                entA.id === entB.id
                  ? { min: "0", max: "1" }
                  : { min: "1", max: "1" },
            },
          ],
        };

        return commitMcdMutation(
          state,
          (mcd) => ({
            ...mcd,
            associations: [...mcd.associations, newAssoc],
          }),
          { nextSelection: { kind: "association", id: assocId } },
        );
      });
      return;
    }

    // Inheritance <-> Entity
    if (source.kind === "inheritance" && target.kind === "entity") {
      get().toggleInheritanceChild(source.id, target.id);
      set({ selection: { kind: "inheritance", id: source.id } });
    } else if (source.kind === "entity" && target.kind === "inheritance") {
      const inh = get().project.mcd.inheritances.find(
        (i) => i.id === target.id,
      );
      if (inh && !inh.parentEntityId) {
        get().updateInheritance(target.id, { parentEntityId: source.id });
      } else {
        get().toggleInheritanceChild(target.id, source.id);
      }
      set({ selection: { kind: "inheritance", id: target.id } });
    }
  },

  autoLayoutMcd: () =>
    set((state) =>
      commitMcdMutation(state, (mcd) => computeMcdAutoLayout(mcd)),
    ),
}));
