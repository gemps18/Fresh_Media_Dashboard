import { supabase } from "@/lib/supabase";

/* The change log is written by the database itself (supabase/changes.sql), so it covers every
   page and can't be edited from the dashboard. This file only reads it. */

export const CHANGE_TYPES = [
  "tasks",
  "ideas",
  "events",
  "leads",
  "accounts",
  "notes",
  "team_members",
] as const;
export type ChangeType = (typeof CHANGE_TYPES)[number];

/* Old and new value, or neither for long texts and lists: then we only know that it changed */
export interface FieldChange {
  from?: unknown;
  to?: unknown;
}

export interface Change {
  id: number;
  at: string;
  actor_id: string;
  actor_name: string; // the name at that moment, for people whose login is gone
  action: "created" | "updated" | "deleted";
  item_type: ChangeType;
  item_id: string;
  title: string;
  account_id: string | null;
  account_name: string | null;
  fields: Record<string, FieldChange>;
}

export interface ChangeFilters {
  person: string; // "all" or a team member's id
  type: "all" | ChangeType;
}

export type ChangePage =
  { kind: "ok"; changes: Change[]; more: boolean } | { kind: "missing" } | { kind: "error" };

const PAGE = 1000; // the most rows the database sends at once

/* The newest changes. "missing" means that supabase/changes.sql hasn't been run yet. */
export async function fetchChanges(filters: ChangeFilters, limit: number): Promise<ChangePage> {
  if (!supabase) return { kind: "error" };
  const rows: Change[] = [];
  const wanted = limit + 1; // one extra tells whether there are older ones
  while (rows.length < wanted) {
    const size = Math.min(PAGE, wanted - rows.length);
    let query = supabase.from("changes").select("*");
    if (filters.person !== "all") query = query.eq("actor_id", filters.person);
    if (filters.type !== "all") query = query.eq("item_type", filters.type);
    const { data, error } = await query
      .order("at", { ascending: false })
      .order("id", { ascending: false })
      .range(rows.length, rows.length + size - 1);
    if (error) {
      return { kind: error.code === "PGRST205" || error.code === "42P01" ? "missing" : "error" };
    }
    rows.push(...(data as Change[]));
    if (data.length < size) break;
  }
  return { kind: "ok", changes: rows.slice(0, limit), more: rows.length > limit };
}

/* What each field is called, reusing the labels of the page where it is edited */
const FIELD_LABELS: Record<ChangeType, Record<string, string>> = {
  tasks: {
    title: "tasks.fieldTitle",
    details: "tasks.fieldDetails",
    assigneeId: "tasks.fieldAssignee",
    accountId: "tasks.fieldClient",
    dueDate: "tasks.fieldDeadline",
    done: "tasks.status",
  },
  ideas: {
    title: "planner.fieldTitle",
    hook: "planner.fieldHook",
    accountId: "tasks.fieldClient",
    platforms: "planner.fieldPlatforms",
    priority: "planner.fieldPriority",
    stage: "planner.fieldStage",
    tags: "planner.fieldTags",
    dueDate: "planner.fieldDue",
    filmDate: "film.filmDate",
    postDate: "film.postDate",
    research: "nav.research",
    script: "film.script",
    caption: "develop.captionTitle",
    shots: "film.shotList",
    format: "bank.format",
    sound: "bank.sound",
    referenceUrl: "bank.reference",
    why: "bank.why",
  },
  events: {
    title: "events.fieldTitle",
    kind: "events.fieldKind",
    accountId: "tasks.fieldClient",
    date: "events.fieldDate",
    start: "events.fieldStart",
    end: "events.fieldEnd",
    timeZone: "events.fieldZone",
    weekly: "events.weekly",
    until: "changes.until",
    skipped: "changes.skipped",
    attendeeIds: "events.fieldPeople",
    meetUrl: "events.fieldMeet",
    location: "events.fieldLocation",
    notes: "events.fieldNotes",
  },
  leads: {
    name: "leads.fieldName",
    contact: "leads.fieldContact",
    stage: "leads.fieldStage",
    value: "leads.fieldValue",
    firstContact: "leads.fieldFirstContact",
    nextAction: "leads.fieldNextAction",
    nextActionDate: "leads.fieldNextActionDate",
    notes: "leads.fieldNotes",
    accountId: "leads.isClient",
  },
  accounts: {
    name: "settings.fieldName",
    niche: "settings.fieldNiche",
    handles: "settings.fieldHandles",
    postsPerWeekGoal: "settings.fieldGoal",
    notionUrl: "settings.fieldNotion",
    stats: "changes.stats",
    hashtags: "trends.tracked",
    tagResults: "changes.tagResults",
  },
  notes: { body: "overview.notes" },
  team_members: { name: "settings.fieldName" },
};

export const fieldLabel = (type: ChangeType, field: string) => FIELD_LABELS[type]?.[field] ?? field;

const DATE_FIELDS = new Set([
  "dueDate",
  "filmDate",
  "postDate",
  "firstContact",
  "nextActionDate",
  "date",
  "until",
]);
export const isDateField = (field: string) => DATE_FIELDS.has(field);

export const hasValues = (change: FieldChange) => "from" in change || "to" in change;
