import { supabase } from "@/lib/supabase";
import { useTaskStore } from "@/store/useTaskStore";
import type { Task, TeamMember } from "@/types";

export const UNASSIGNED = "none";

export interface TaskFilters {
  person: string; // "all", UNASSIGNED or a team member's id
  client: string; // "all" or an account id
  done: boolean;
}

/* "ana" becomes "Ana". Names start as the first part of an email, which is usually lowercase. */
export const capitalize = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/* Someone whose login was deleted no longer counts as the assignee */
export const assigneeOf = (task: Task, members: TeamMember[]) =>
  members.find((m) => m.id === task.assigneeId);

export const matchesPerson = (task: Task, person: string, members: TeamMember[]) =>
  person === "all" || (assigneeOf(task, members)?.id ?? UNASSIGNED) === person;

/* Open tasks: earliest deadline first, no deadline last. Done tasks: last finished first. */
export const sortTasks = (tasks: Task[]) =>
  [...tasks].sort((a, b) => {
    if (a.done && b.done) return (b.doneAt ?? "").localeCompare(a.doneAt ?? "");
    if (a.dueDate !== b.dueDate) {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

/* Returns false when the name couldn't be saved */
export async function renameMember(id: string, name: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase
    .from("team_members")
    .update({ name })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return false;
  useTaskStore.setState((s) => ({
    members: s.members.map((m) => (m.id === id ? { ...m, name } : m)),
  }));
  return true;
}
