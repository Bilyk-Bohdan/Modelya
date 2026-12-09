import { create } from "zustand";
import {
  createEcommerceExampleProject,
  createEmptyProject,
  type MldOptions,
  type ModelyaProject,
  type SqlDialect,
} from "@/core";

interface ProjectState {
  project: ModelyaProject;
  sqlDialect: SqlDialect;
  quoteAllIdentifiers: boolean;
  setSqlDialect: (dialect: SqlDialect) => void;
  setQuoteAllIdentifiers: (quote: boolean) => void;
  updateMldOptions: (patch: Partial<MldOptions>) => void;
  loadExampleProject: () => void;
  loadEmptyProject: () => void;
  setProject: (project: ModelyaProject) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  project: createEcommerceExampleProject(),
  sqlDialect: "postgresql",
  quoteAllIdentifiers: false,
  setSqlDialect: (sqlDialect) => set({ sqlDialect }),
  setQuoteAllIdentifiers: (quoteAllIdentifiers) => set({ quoteAllIdentifiers }),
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
  loadExampleProject: () => set({ project: createEcommerceExampleProject() }),
  loadEmptyProject: () => set({ project: createEmptyProject() }),
  setProject: (project) => set({ project }),
}));
