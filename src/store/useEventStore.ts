import { create } from "zustand";
import type { TeamEvent } from "@/types";
import { useAuthStore } from "./useAuthStore";

export type NewEvent = Pick<
  TeamEvent,
  "kind" | "title" | "date" | "start" | "end" | "timeZone" | "accountId" | "weekly"
>;

interface EventState {
  available: boolean; // false until supabase/events.sql has been run on the database
  events: TeamEvent[]; // the events of every client, plus the team's own
  addEvent: (event: NewEvent) => string; // returns the new event's id
  updateEvent: (id: string, patch: Partial<TeamEvent>) => void;
  removeEvent: (id: string) => void;
  removeAccountEvents: (accountId: string) => void;
}

/* Events live in the database; src/lib/cloud.ts loads and saves them */
export const useEventStore = create<EventState>()((set) => ({
  available: false,
  events: [],
  addEvent: (input) => {
    const event: TeamEvent = {
      ...input,
      id: crypto.randomUUID(),
      skipped: [],
      attendeeIds: [],
      location: "",
      notes: "",
      createdBy: useAuthStore.getState().session?.user.id,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ events: [...s.events, event] }));
    return event.id;
  },
  updateEvent: (id, patch) =>
    set((s) => ({ events: s.events.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
  removeEvent: (id) => set((s) => ({ events: s.events.filter((x) => x.id !== id) })),
  removeAccountEvents: (accountId) =>
    set((s) => ({ events: s.events.filter((x) => x.accountId !== accountId) })),
}));
