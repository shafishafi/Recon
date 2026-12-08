import { create } from "zustand";
import type { AlignmentStatus } from "../types";

export type StatusFilter = "all" | AlignmentStatus;

interface ReconUIState {
  selectedInterventionId: string | null;
  statusFilter: StatusFilter;
  activePolicyFilename: string;
  setSelectedInterventionId: (id: string | null) => void;
  setStatusFilter: (filter: StatusFilter) => void;
  setActivePolicyFilename: (filename: string) => void;
}

export const useReconStore = create<ReconUIState>((set) => ({
  selectedInterventionId: null,
  statusFilter: "all",
  activePolicyFilename: "release-policy.md",
  setSelectedInterventionId: (id) => set({ selectedInterventionId: id }),
  setStatusFilter: (filter) => set({ statusFilter: filter }),
  setActivePolicyFilename: (filename) => set({ activePolicyFilename: filename }),
}));
