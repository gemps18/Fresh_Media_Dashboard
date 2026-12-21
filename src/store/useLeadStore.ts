import { create } from "zustand";
import type { Lead } from "@/types";
import { useAuthStore } from "./useAuthStore";

export type NewLead = Pick<Lead, "name" | "contact" | "value" | "firstContact" | "nextAction">;

interface LeadState {
  available: boolean; // false until supabase/leads.sql has been run on the database
  leads: Lead[];
  addLead: (lead: NewLead) => void;
  updateLead: (id: string, patch: Partial<Lead>) => void; // also stamps the last update
  removeLead: (id: string) => void;
}

/* Leads live in the database; src/lib/cloud.ts loads and saves them */
export const useLeadStore = create<LeadState>()((set) => ({
  available: false,
  leads: [],
  addLead: (input) => {
    const now = new Date().toISOString();
    const lead: Lead = {
      ...input,
      id: crypto.randomUUID(),
      stage: "outreach",
      notes: "",
      lastUpdate: now,
      createdBy: useAuthStore.getState().session?.user.id,
      createdAt: now,
    };
    set((s) => ({ leads: [...s.leads, lead] }));
  },
  updateLead: (id, patch) =>
    set((s) => ({
      leads: s.leads.map((x) =>
        x.id === id ? { ...x, ...patch, lastUpdate: new Date().toISOString() } : x,
      ),
    })),
  removeLead: (id) => set((s) => ({ leads: s.leads.filter((x) => x.id !== id) })),
}));
