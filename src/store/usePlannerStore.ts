import { useMemo } from "react";
import { create } from "zustand";
import type { Idea } from "@/types";
import { useActiveAccount } from "./useAccountStore";
import { useAuthStore } from "./useAuthStore";

export type IdeaBrief = Pick<Idea, "format" | "sound" | "referenceUrl" | "why">;

interface PlannerState {
  ideas: Idea[];
  notes: Record<string, string>; // weekly notes, keyed by account id
  addIdea: (accountId: string, title: string, hook?: string, brief?: IdeaBrief) => string;
  updateIdea: (id: string, patch: Partial<Idea>) => void;
  removeIdea: (id: string) => void;
  setNote: (accountId: string, text: string) => void;
  removeAccountData: (accountId: string) => void;
}

/* Ideas and notes live in the database; src/lib/cloud.ts loads and saves them */
export const usePlannerStore = create<PlannerState>()((set) => ({
  ideas: [],
  notes: {},
  addIdea: (accountId, title, hook = "", brief = { format: "", sound: "", why: "" }) => {
    const id = crypto.randomUUID();
    const idea: Idea = {
      id,
      accountId,
      title,
      hook,
      platforms: [],
      priority: "medium",
      stage: "idea",
      tags: [],
      research: [],
      script: { hook: "", main: "", cta: "" },
      caption: "",
      shots: [],
      ...brief,
      createdBy: useAuthStore.getState().session?.user.id,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ ideas: [idea, ...s.ideas] }));
    return id;
  },
  updateIdea: (id, patch) =>
    set((s) => ({
      ideas: s.ideas.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    })),
  removeIdea: (id) => set((s) => ({ ideas: s.ideas.filter((i) => i.id !== id) })),
  setNote: (accountId, text) => set((s) => ({ notes: { ...s.notes, [accountId]: text } })),
  removeAccountData: (accountId) =>
    set((s) => {
      const notes = { ...s.notes };
      delete notes[accountId];
      return { ideas: s.ideas.filter((i) => i.accountId !== accountId), notes };
    }),
}));

/* The ideas of the account that is currently selected */
export const useAccountIdeas = () => {
  const account = useActiveAccount();
  const ideas = usePlannerStore((s) => s.ideas);
  return useMemo(() => ideas.filter((i) => i.accountId === account.id), [ideas, account.id]);
};
