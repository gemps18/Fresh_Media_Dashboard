import type { Idea, Platform, Priority, Stage } from "@/types";

export const STAGES: Stage[] = [
  "idea",
  "scripting",
  "needToFilm",
  "filming",
  "editing",
  "review",
  "posted",
];
export const PRIORITIES: Priority[] = ["high", "medium", "low"];

export const PRIORITY_STYLE: Record<Priority, string> = {
  high: "bg-danger-soft text-danger",
  medium: "bg-warning-soft text-[#6b4f00]",
  low: "bg-success-soft text-success",
};

export const STAGE_COLOR: Record<Stage, string> = {
  idea: "var(--muted)",
  scripting: "var(--primary)",
  needToFilm: "var(--warning)",
  filming: "var(--warning)",
  editing: "var(--primary)",
  review: "var(--warning)",
  posted: "var(--success)",
};

export interface IdeaFilters {
  query: string;
  platform: "all" | Platform;
  priority: "all" | Priority;
  stage: "all" | Stage;
  tag: string; // "all" or a tag
}

export const filterIdeas = (ideas: Idea[], f: IdeaFilters) => {
  const q = f.query.trim().toLowerCase();
  return ideas.filter(
    (i) =>
      (f.platform === "all" || i.platforms.includes(f.platform)) &&
      (f.priority === "all" || i.priority === f.priority) &&
      (f.stage === "all" || i.stage === f.stage) &&
      (f.tag === "all" || i.tags.includes(f.tag)) &&
      (!q ||
        i.title.toLowerCase().includes(q) ||
        i.hook.toLowerCase().includes(q) ||
        i.tags.some((tag) => tag.includes(q))),
  );
};

export const allTags = (ideas: Idea[]) => [...new Set(ideas.flatMap((i) => i.tags))].sort();

/* "#Behind The Scenes" becomes "behind-the-scenes" */
export const normalizeTag = (s: string) =>
  s.trim().replace(/^#+/, "").toLowerCase().replace(/\s+/g, "-");

/* Past its due date and not posted yet */
export const isOverdue = (idea: Idea, today: string) =>
  !!idea.dueDate && idea.dueDate < today && idea.stage !== "posted";

/* Earliest due date first; ideas without one go last, newest first */
export const sortByDue = (ideas: Idea[]) =>
  [...ideas].sort((a, b) => {
    if (a.dueDate && b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title);
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

/* Only http and https links to a real-looking address are accepted, not loose words */
export function normalizeUrl(raw: string) {
  const v = raw.trim();
  if (!v || /\s/.test(v)) return undefined;
  const withProtocol = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withProtocol);
    return url.hostname.includes(".") ? url.href : undefined;
  } catch {
    return undefined;
  }
}
