import { create } from "zustand";
import {
  computeAssociationAutoPosition,
  computeMcdAutoLayout,
  computeMldAutoLayout,
  createEcommerceExampleProject,
  createEmptyProject,
  deserializeProject,
  serializeProject,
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

export interface DocumentTab {
  tabId: string;
  project: ModelyaProject;
  filePath: string | null;
  isDirty: boolean;
  past: McdModel[];
  future: McdModel[];
  selection: EditorSelection | null;
  selectedMldTableId: string | null;
}

export const AUTOSAVE_STORAGE_KEY = "modelya-autosave-v1";
const MAX_HISTORY = 50;

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function cloneMcd(mcd: McdModel): McdModel {
  return structuredClone(mcd);
}

function createTab(
  project: ModelyaProject,
  filePath: string | null = null,
  isDirty = false,
): DocumentTab {
  return {
    tabId: makeId("tab"),
    project,
    filePath,
    isDirty,
    past: [],
    future: [],
    selection: null,
    selectedMldTableId: null,
  };
}

interface PersistedWorkspace {
  version: 1;
  activeTabId: string;
  tabs: Array<{
    tabId: string;
    filePath: string | null;
    isDirty: boolean;
    rawProject: string;
  }>;
}

function loadAutosavedWorkspace(): {
  tabs: DocumentTab[];
  activeTabId: string;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
    if (parsed.version !== 1 || !Array.isArray(parsed.tabs) || parsed.tabs.length === 0) {
      return null;
    }

    const tabs: DocumentTab[] = [];
    for (const entry of parsed.tabs) {
      if (typeof entry.rawProject !== "string") continue;
      const result = deserializeProject(entry.rawProject);
      if (!result.ok) continue;
      tabs.push({
        tabId: typeof entry.tabId === "string" ? entry.tabId : makeId("tab"),
        project: result.project,
        filePath: typeof entry.filePath === "string" ? entry.filePath : null,
        isDirty: Boolean(entry.isDirty),
        past: [],
        future: [],
        selection: null,
        selectedMldTableId: null,
      });
    }

    if (tabs.length === 0) return null;
    const activeTabId = tabs.some((t) => t.tabId === parsed.activeTabId)
      ? parsed.activeTabId!
      : tabs[0].tabId;

    return { tabs, activeTabId };
  } catch {
    return null;
  }
}

export function persistWorkspaceNow(
  tabs: DocumentTab[],
  activeTabId: string,
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: PersistedWorkspace = {
      version: 1,
      activeTabId,
      tabs: tabs.map((t) => ({
        tabId: t.tabId,
        filePath: t.filePath,
        isDirty: t.isDirty,
        rawProject: serializeProject(t.project),
      })),
    };
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota / private mode storage errors
  }
}

interface ProjectState {
  // Multi-tab workspace
  tabs: DocumentTab[];
  activeTabId: string;
  showWelcome: boolean;
  lastAutosavedAt: string | null;

  // Active tab mirrored fields (always synced with active tab)
  project: ModelyaProject;
  filePath: string | null;
  isDirty: boolean;
  sqlDialect: SqlDialect;
  quoteAllIdentifiers: boolean;
  selection: EditorSelection | null;
  selectedMldTableId: string | null;
  past: McdModel[];
  future: McdModel[];

  // Multi-tab & Welcome actions
  setShowWelcome: (show: boolean) => void;
  openTabWithProject: (
    project: ModelyaProject,
    filePath?: string | null,
  ) => string;
  createNewTab: (name?: string) => string;
  switchTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  markActiveTabSaved: (filePath?: string | null) => void;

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

  // Project lifecycle (replaces active tab content)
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
  resetAssociationPosition: (assocId: string) => void;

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

function syncActiveTabSlice(
  state: ProjectState,
  overrides: Partial<
    Pick<
      DocumentTab,
      | "project"
      | "filePath"
      | "isDirty"
      | "past"
      | "future"
      | "selection"
      | "selectedMldTableId"
    >
  >,
): Partial<ProjectState> {
  const nextProject = overrides.project ?? state.project;
  const nextFilePath =
    "filePath" in overrides ? (overrides.filePath ?? null) : state.filePath;
  const nextIsDirty =
    "isDirty" in overrides ? Boolean(overrides.isDirty) : state.isDirty;
  const nextPast = overrides.past ?? state.past;
  const nextFuture = overrides.future ?? state.future;
  const nextSelection =
    "selection" in overrides ? (overrides.selection ?? null) : state.selection;
  const nextMldSel =
    "selectedMldTableId" in overrides
      ? (overrides.selectedMldTableId ?? null)
      : state.selectedMldTableId;

  const tabs = state.tabs.map((tab) =>
    tab.tabId === state.activeTabId
      ? {
          ...tab,
          project: nextProject,
          filePath: nextFilePath,
          isDirty: nextIsDirty,
          past: nextPast,
          future: nextFuture,
          selection: nextSelection,
          selectedMldTableId: nextMldSel,
        }
      : tab,
  );

  return {
    tabs,
    project: nextProject,
    filePath: nextFilePath,
    isDirty: nextIsDirty,
    past: nextPast,
    future: nextFuture,
    selection: nextSelection,
    selectedMldTableId: nextMldSel,
  };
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

  const nextProject: ModelyaProject = {
    ...state.project,
    updatedAt: new Date().toISOString(),
    mcd: nextMcd,
  };

  return syncActiveTabSlice(state, {
    project: nextProject,
    isDirty: true,
    past,
    future: options?.skipHistory ? state.future : [],
    ...(options && "nextSelection" in options
      ? { selection: options.nextSelection }
      : {}),
  });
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

const restored = loadAutosavedWorkspace();
const defaultTab = createTab(createEcommerceExampleProject(), null, false);
const initialTabs = restored?.tabs ?? [defaultTab];
const initialActiveTab =
  initialTabs.find((t) => t.tabId === restored?.activeTabId) ?? initialTabs[0];

export const useProjectStore = create<ProjectState>((set, get) => ({
  tabs: initialTabs,
  activeTabId: initialActiveTab.tabId,
  showWelcome: false,
  lastAutosavedAt: null,

  project: initialActiveTab.project,
  filePath: initialActiveTab.filePath,
  isDirty: initialActiveTab.isDirty,
  sqlDialect: "postgresql",
  quoteAllIdentifiers: false,
  selection: initialActiveTab.selection,
  selectedMldTableId: initialActiveTab.selectedMldTableId,
  past: initialActiveTab.past,
  future: initialActiveTab.future,

  setShowWelcome: (showWelcome) => set({ showWelcome }),

  openTabWithProject: (project, filePath = null) => {
    // If filePath already open in an existing tab, focus it
    const existing = filePath
      ? get().tabs.find((t) => t.filePath === filePath)
      : undefined;
    if (existing) {
      get().switchTab(existing.tabId);
      set({ showWelcome: false });
      return existing.tabId;
    }

    const newTab = createTab(project, filePath, false);
    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.tabId,
      showWelcome: false,
      project: newTab.project,
      filePath: newTab.filePath,
      isDirty: false,
      past: [],
      future: [],
      selection: null,
      selectedMldTableId: null,
    }));
    return newTab.tabId;
  },

  createNewTab: (name) => {
    const count = get().tabs.length + 1;
    const project = createEmptyProject(name ?? `Schéma ${count}`);
    return get().openTabWithProject(project, null);
  },

  switchTab: (tabId) =>
    set((state) => {
      if (tabId === state.activeTabId) {
        return { showWelcome: false };
      }
      const target = state.tabs.find((t) => t.tabId === tabId);
      if (!target) return state;

      // Snapshot current active tab first
      const synced = syncActiveTabSlice(state, {});
      const tabs = synced.tabs ?? state.tabs;
      const freshTarget = tabs.find((t) => t.tabId === tabId) ?? target;

      return {
        tabs,
        activeTabId: freshTarget.tabId,
        showWelcome: false,
        project: freshTarget.project,
        filePath: freshTarget.filePath,
        isDirty: freshTarget.isDirty,
        past: freshTarget.past,
        future: freshTarget.future,
        selection: freshTarget.selection,
        selectedMldTableId: freshTarget.selectedMldTableId,
      };
    }),

  closeTab: (tabId) =>
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId);
      if (idx === -1) return state;

      const remaining = state.tabs.filter((t) => t.tabId !== tabId);

      if (remaining.length === 0) {
        // Keep a clean empty fallback tab behind the welcome screen
        const fallback = createTab(createEmptyProject("Nouveau projet"), null, false);
        return {
          tabs: [fallback],
          activeTabId: fallback.tabId,
          showWelcome: true,
          project: fallback.project,
          filePath: null,
          isDirty: false,
          past: [],
          future: [],
          selection: null,
          selectedMldTableId: null,
        };
      }

      if (tabId !== state.activeTabId) {
        return { tabs: remaining };
      }

      const nextActive = remaining[Math.min(idx, remaining.length - 1)];
      return {
        tabs: remaining,
        activeTabId: nextActive.tabId,
        project: nextActive.project,
        filePath: nextActive.filePath,
        isDirty: nextActive.isDirty,
        past: nextActive.past,
        future: nextActive.future,
        selection: nextActive.selection,
        selectedMldTableId: nextActive.selectedMldTableId,
      };
    }),

  markActiveTabSaved: (filePath) =>
    set((state) =>
      syncActiveTabSlice(state, {
        isDirty: false,
        filePath: filePath !== undefined ? filePath : state.filePath,
      }),
    ),

  setSqlDialect: (sqlDialect) => set({ sqlDialect }),
  setQuoteAllIdentifiers: (quoteAllIdentifiers) => set({ quoteAllIdentifiers }),

  setSelectedMldTableId: (selectedMldTableId) =>
    set((state) => syncActiveTabSlice(state, { selectedMldTableId })),

  setMldTablePosition: (sourceId, position) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId] ?? {};
      return syncActiveTabSlice(state, {
        isDirty: true,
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
      });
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
      return syncActiveTabSlice(state, {
        isDirty: true,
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
      });
    }),

  addMldCustomIndex: (sourceId, index) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId] ?? {};
      const existing = current.indexes ?? [];
      return syncActiveTabSlice(state, {
        isDirty: true,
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
      });
    }),

  deleteMldCustomIndex: (sourceId, indexName) =>
    set((state) => {
      const current = state.project.mldOptions.tableOverrides[sourceId];
      if (!current?.indexes) return state;
      return syncActiveTabSlice(state, {
        isDirty: true,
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
      });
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
      return syncActiveTabSlice(state, {
        isDirty: true,
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: nextOverrides,
          },
        },
      });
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
      return syncActiveTabSlice(state, {
        isDirty: true,
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            tableOverrides: nextOverrides,
          },
        },
      });
    }),

  updateMldOptions: (patch) =>
    set((state) =>
      syncActiveTabSlice(state, {
        isDirty: true,
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mldOptions: {
            ...state.project.mldOptions,
            ...patch,
          },
        },
      }),
    ),

  setProjectName: (name) =>
    set((state) =>
      syncActiveTabSlice(state, {
        isDirty: true,
        project: {
          ...state.project,
          name,
          updatedAt: new Date().toISOString(),
        },
      }),
    ),

  loadExampleProject: () =>
    set((state) =>
      syncActiveTabSlice(state, {
        project: createEcommerceExampleProject(),
        filePath: null,
        isDirty: false,
        selection: null,
        selectedMldTableId: null,
        past: [],
        future: [],
      }),
    ),

  loadEmptyProject: () =>
    set((state) =>
      syncActiveTabSlice(state, {
        project: createEmptyProject(),
        filePath: null,
        isDirty: false,
        selection: null,
        selectedMldTableId: null,
        past: [],
        future: [],
      }),
    ),

  setProject: (project) =>
    set((state) =>
      syncActiveTabSlice(state, {
        project,
        isDirty: false,
        selection: null,
        selectedMldTableId: null,
        past: [],
        future: [],
      }),
    ),

  setSelection: (selection) =>
    set((state) => syncActiveTabSlice(state, { selection })),

  deleteSelection: () => {
    const { selection, deleteEntity, deleteAssociation, deleteInheritance } =
      get();
    if (!selection) return;
    if (selection.kind === "entity") deleteEntity(selection.id);
    else if (selection.kind === "association") deleteAssociation(selection.id);
    else if (selection.kind === "inheritance") deleteInheritance(selection.id);
  },

  recordHistorySnapshot: () =>
    set((state) =>
      syncActiveTabSlice(state, {
        past: [
          ...state.past.slice(-(MAX_HISTORY - 1)),
          cloneMcd(state.project.mcd),
        ],
        future: [],
      }),
    ),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return syncActiveTabSlice(state, {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mcd: previous,
        },
        isDirty: true,
        past: state.past.slice(0, -1),
        future: [cloneMcd(state.project.mcd), ...state.future].slice(
          0,
          MAX_HISTORY,
        ),
        selection: null,
      });
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return syncActiveTabSlice(state, {
        project: {
          ...state.project,
          updatedAt: new Date().toISOString(),
          mcd: next,
        },
        isDirty: true,
        past: [...state.past, cloneMcd(state.project.mcd)].slice(-MAX_HISTORY),
        future: state.future.slice(1),
        selection: null,
      });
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
                ? {
                    ...e,
                    attributes: [...e.attributes, makeAttr(e.attributes.length)],
                  }
                : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId
              ? {
                  ...a,
                  attributes: [...a.attributes, makeAttr(a.attributes.length)],
                }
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
              e.id === ownerId
                ? { ...e, attributes: patchList(e.attributes) }
                : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId
              ? { ...a, attributes: patchList(a.attributes) }
              : a,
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
                ? {
                    ...e,
                    attributes: e.attributes.filter((a) => a.id !== attrId),
                  }
                : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId
              ? {
                  ...a,
                  attributes: a.attributes.filter((x) => x.id !== attrId),
                }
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
              e.id === ownerId
                ? { ...e, attributes: reorder(e.attributes) }
                : e,
            ),
          };
        }
        return {
          ...mcd,
          associations: mcd.associations.map((a) =>
            a.id === ownerId
              ? { ...a, attributes: reorder(a.attributes) }
              : a,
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
            links: a.links.map((l) =>
              l.id === linkId ? { ...l, ...patch } : l,
            ),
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

  resetAssociationPosition: (assocId) =>
    set((state) =>
      commitMcdMutation(state, (mcd) => ({
        ...mcd,
        associations: mcd.associations.map((a) =>
          a.id === assocId
            ? {
                ...a,
                manualPosition: false,
                position: computeAssociationAutoPosition(a, mcd.entities),
              }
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
            const nextEntities = mcd.entities.map((e) =>
              e.id === id ? { ...e, position } : e,
            );
            // Auto-follow: re-center connected associations unless manually positioned by the user
            const nextAssociations = mcd.associations.map((assoc) => {
              if (assoc.manualPosition) return assoc;
              if (!assoc.links.some((l) => l.entityId === id)) return assoc;
              return {
                ...assoc,
                position: computeAssociationAutoPosition(assoc, nextEntities),
              };
            });
            return {
              ...mcd,
              entities: nextEntities,
              associations: nextAssociations,
            };
          }
          if (kind === "association") {
            return {
              ...mcd,
              associations: mcd.associations.map((a) =>
                a.id === id ? { ...a, position, manualPosition: true } : a,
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

    if (source.kind === "entity" && target.kind === "association") {
      get().addAssociationLink(target.id, source.id);
      get().setSelection({ kind: "association", id: target.id });
      return;
    }
    if (source.kind === "association" && target.kind === "entity") {
      get().addAssociationLink(source.id, target.id);
      get().setSelection({ kind: "association", id: source.id });
      return;
    }

    if (source.kind === "entity" && target.kind === "entity") {
      set((state) => {
        const entA = state.project.mcd.entities.find((e) => e.id === source.id);
        const entB = state.project.mcd.entities.find((e) => e.id === target.id);
        if (!entA || !entB) return state;

        const assocId = makeId("assoc");
        const count = state.project.mcd.associations.length + 1;
        const draftAssoc: McdAssociation = {
          id: assocId,
          name: `Assoc${count}`,
          position: { x: 0, y: 0 },
          manualPosition: false,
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
        const newAssoc: McdAssociation = {
          ...draftAssoc,
          position: computeAssociationAutoPosition(
            draftAssoc,
            state.project.mcd.entities,
          ),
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

    if (source.kind === "inheritance" && target.kind === "entity") {
      get().toggleInheritanceChild(source.id, target.id);
      get().setSelection({ kind: "inheritance", id: source.id });
    } else if (source.kind === "entity" && target.kind === "inheritance") {
      const inh = get().project.mcd.inheritances.find(
        (i) => i.id === target.id,
      );
      if (inh && !inh.parentEntityId) {
        get().updateInheritance(target.id, { parentEntityId: source.id });
      } else {
        get().toggleInheritanceChild(target.id, source.id);
      }
      get().setSelection({ kind: "inheritance", id: target.id });
    }
  },

  autoLayoutMcd: () =>
    set((state) =>
      commitMcdMutation(state, (mcd) => computeMcdAutoLayout(mcd)),
    ),
}));

// Debounced local autosave whenever open tabs or active tab changes
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
useProjectStore.subscribe((state, prevState) => {
  if (
    state.tabs !== prevState.tabs ||
    state.activeTabId !== prevState.activeTabId
  ) {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
    }
    autosaveTimer = setTimeout(() => {
      const latest = useProjectStore.getState();
      persistWorkspaceNow(latest.tabs, latest.activeTabId);
      useProjectStore.setState({ lastAutosavedAt: new Date().toISOString() });
    }, 350);
  }
});
