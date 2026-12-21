import { addDays, fromISO } from "@/lib/dates";
import { isOpen } from "@/lib/leads";
import type { Lead, Task } from "@/types";

/* Notifications are worked out from the tasks and leads themselves, so finishing, deleting or
   rescheduling one updates them for everyone. Only "last seen" is stored, once per person. */

const SOON_DAYS = 3; // deadlines appear this many days ahead
const KEEP_DAYS = 14; // assignments stay listed this long, or longer until they are seen

export interface Notification {
  id: string;
  kind: "assigned" | "deadline";
  item: { type: "task"; task: Task } | { type: "lead"; lead: Lead };
  dueDate?: string; // YYYY-MM-DD
  at: string; // the moment it became news; newer than "last seen" means unread
}

const itemId = (n: Notification) => (n.item.type === "task" ? n.item.task.id : n.item.lead.id);

const startOfDay = (iso: string) => fromISO(iso).toISOString();
const latest = (a: string, b = "") => (a > b ? a : b);

/* A deadline is news three times: when it gets close, on the day itself, and once it has passed */
function deadlineMoment(dueDate: string, today: string) {
  if (dueDate < today) return startOfDay(addDays(dueDate, 1));
  if (dueDate === today) return startOfDay(dueDate);
  return startOfDay(addDays(dueDate, -SOON_DAYS));
}

/* A person's own tasks, plus the next actions of every open lead, which belong to the whole team */
export function notificationsFor(
  me: string,
  tasks: Task[],
  leads: Lead[],
  today: string,
  seenAt: string,
): { assigned: Notification[]; deadlines: Notification[] } {
  const mine = tasks.filter((x) => x.assigneeId === me && !x.done);
  const lastDay = addDays(today, SOON_DAYS);
  const oldest = startOfDay(addDays(today, -KEEP_DAYS));

  const assigned = mine
    .flatMap((task): Notification[] => {
      const at = task.assignedAt;
      if (!at || task.assignedBy === me || (at < oldest && at <= seenAt)) return [];
      const item = { type: "task", task } as const;
      return [{ id: `assigned-${task.id}`, kind: "assigned", item, dueDate: task.dueDate, at }];
    })
    .sort((a, b) => b.at.localeCompare(a.at));

  const deadlines: Notification[] = [];
  for (const task of mine) {
    if (!task.dueDate || task.dueDate > lastDay) continue;
    deadlines.push({
      id: `task-${task.id}`,
      kind: "deadline",
      item: { type: "task", task },
      dueDate: task.dueDate,
      at: latest(deadlineMoment(task.dueDate, today), task.rescheduledAt),
    });
  }
  for (const lead of leads) {
    const due = lead.nextActionDate;
    if (!isOpen(lead) || !due || due > lastDay) continue;
    deadlines.push({
      id: `lead-${lead.id}`,
      kind: "deadline",
      item: { type: "lead", lead },
      dueDate: due,
      at: deadlineMoment(due, today),
    });
  }
  deadlines.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  return { assigned, deadlines };
}

/* A new task that is also due soon is listed twice but counts once */
export const countUnread = (list: Notification[], seenAt: string) =>
  new Set(list.filter((n) => n.at > seenAt).map(itemId)).size;

/* "Seen" moves to the newest notification on screen, not to the current time, so something
   assigned a moment ago that hasn't reached this device yet still shows up as unread */
export const newestMoment = (list: Notification[], seenAt: string) =>
  list.reduce((max, n) => latest(n.at, max), seenAt);
