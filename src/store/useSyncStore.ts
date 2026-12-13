import { create } from "zustand";

export type SyncPhase = "idle" | "loading" | "ready" | "error";
export type SyncStatus = "saved" | "saving" | "error";

interface SyncState {
  phase: SyncPhase; // the first load of the workspace
  status: SyncStatus; // saving changes afterwards
  message: string; // the technical reason when something fails
}

export const useSyncStore = create<SyncState>()(() => ({
  phase: "idle",
  status: "saved",
  message: "",
}));
