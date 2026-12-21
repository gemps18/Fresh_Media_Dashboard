import { create } from "zustand";
import type { Task, TeamMember } from "@/types";
import { useAuthStore } from "./useAuthStore";

export type NewTask = Pick<Task, "accountId" | "title" | "assigneeId" | "dueDate">;

interface TaskState {
  available: boolean; // false until supabase/tasks.sql has been run on the database
  members: TeamMember[];
  tasks: Task[]; // the tasks of every account, not just the active one
  addTask: (task: NewTask) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  removeTask: (id: string) => void;
  removeAccountTasks: (accountId: string) => void;
}

/* Tasks and team members live in the database; src/lib/cloud.ts loads and saves them */
export const useTaskStore = create<TaskState>()((set) => ({
  available: false,
  members: [],
  tasks: [],
  addTask: (input) => {
    const task: Task = {
      ...input,
      id: crypto.randomUUID(),
      details: "",
      done: false,
      createdBy: useAuthStore.getState().session?.user.id,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ tasks: [task, ...s.tasks] }));
  },
  updateTask: (id, patch) =>
    set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
  removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((x) => x.id !== id) })),
  removeAccountTasks: (accountId) =>
    set((s) => ({ tasks: s.tasks.filter((x) => x.accountId !== accountId) })),
}));
