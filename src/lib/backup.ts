import { useAccountStore } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useEventStore } from "@/store/useEventStore";
import { useLeadStore } from "@/store/useLeadStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useUiStore } from "@/store/useUiStore";
import { todayISO } from "@/lib/dates";
import { EVENT_KINDS, isTimeZone } from "@/lib/events";
import { LEAD_STAGES } from "@/lib/leads";
import { PRIORITIES, STAGES, normalizeTag } from "@/lib/planner";
import { PLATFORMS } from "@/lib/stats";
import type {
  Account,
  HashtagPost,
  Idea,
  Lead,
  Platform,
  Post,
  ResearchItem,
  ResearchKind,
  Shot,
  Task,
  TeamEvent,
  TrackedHashtag,
} from "@/types";

const APP_ID = "fresh-media-dashboard";
const VERSION = 1;
const RESEARCH_KINDS: readonly ResearchKind[] = [
  "inspiration",
  "competitor",
  "question",
  "keyword",
  "hook",
];

export interface BackupData {
  app: string;
  version: number;
  exportedAt: string;
  accounts: Account[];
  activeAccountId: string;
  ideas: Idea[];
  notes: Record<string, string>;
  tasks?: Task[]; // missing in backups made before the to-do list existed
  events?: TeamEvent[]; // missing in backups made before the team calendar existed
  leads?: Lead[]; // missing in backups made before the leads page existed
}

export type ParseResult =
  | { kind: "ok"; data: BackupData }
  | { kind: "error"; error: "notJson" | "notBackup" | "newer" | "empty" };

/* ---------- Small checks ---------- */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const optNum = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const day = (v: unknown) => (isDay(v) ? v : undefined);
const time = (v: unknown) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined;
const isPlatform = (v: unknown): v is Platform => v === "tt" || v === "ig" || v === "yt";

function oneOf<T extends string>(list: readonly T[], v: unknown, fallback: T): T {
  return list.find((x) => x === v) ?? fallback;
}

/* Only http and https links survive */
function httpUrl(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/* ---------- Cleaners ---------- */

function cleanPost(v: unknown, platform: Platform, index: number): Post | null {
  if (!isRecord(v)) return null;
  const date = v.date;
  if (!isDay(date)) return null;
  return {
    id: str(v.id) || `${platform}-import-${index}`,
    caption: str(v.caption),
    date,
    views: optNum(v.views),
    likes: num(v.likes),
    comments: num(v.comments),
    shares: optNum(v.shares),
    saves: optNum(v.saves),
    type: typeof v.type === "string" ? v.type : undefined,
    cover: httpUrl(v.cover),
    url: httpUrl(v.url) ?? "#",
  };
}

function cleanHashtagPost(v: unknown): HashtagPost | null {
  if (!isRecord(v)) return null;
  const platform = v.platform;
  const date = v.date;
  if (!isPlatform(platform) || !isDay(date)) return null;
  return {
    platform,
    creator: str(v.creator),
    views: num(v.views),
    date,
    url: httpUrl(v.url) ?? "#",
  };
}

function cleanHashtag(v: unknown): TrackedHashtag | null {
  if (!isRecord(v)) return null;
  const tag = str(v.tag).trim().replace(/^#+/, "").replace(/\s+/g, "").toLowerCase();
  if (!tag) return null;
  const platforms = [...new Set(arr(v.platforms).filter(isPlatform))];
  return {
    tag,
    platforms: platforms.length > 0 ? platforms : ["tt", "ig"],
    paused: v.paused === true,
    posts: arr(v.posts)
      .map(cleanHashtagPost)
      .filter((p): p is HashtagPost => p !== null),
  };
}

export function cleanAccount(v: unknown): Account | null {
  if (!isRecord(v)) return null;
  const id = str(v.id).trim();
  const name = str(v.name).trim();
  if (!id || !name) return null;

  const handlesIn = isRecord(v.handles) ? v.handles : {};
  const followersIn = isRecord(v.followers) ? v.followers : {};
  const postsIn = isRecord(v.posts) ? v.posts : {};

  const handles: Account["handles"] = {};
  const followers: Account["followers"] = {};
  const posts: Account["posts"] = { tt: [], ig: [], yt: [] };

  for (const p of PLATFORMS) {
    const handle = str(handlesIn[p]).replace(/\s+/g, "").replace(/^@+/, "");
    if (handle) handles[p] = handle;
    const count = optNum(followersIn[p]);
    if (count !== undefined) followers[p] = count;
    posts[p] = arr(postsIn[p])
      .map((item, i) => cleanPost(item, p, i))
      .filter((post): post is Post => post !== null);
  }

  const seen = new Set<string>();
  const hashtags: TrackedHashtag[] = [];
  for (const item of arr(v.hashtags)) {
    const h = cleanHashtag(item);
    if (h && !seen.has(h.tag)) {
      seen.add(h.tag);
      hashtags.push(h);
    }
  }

  const notion = httpUrl(v.notionUrl);
  const goal = Math.round(num(v.postsPerWeekGoal)) || 5;

  return {
    id,
    name,
    niche: str(v.niche),
    handles,
    postsPerWeekGoal: Math.min(50, Math.max(1, goal)),
    dataAsOf: day(v.dataAsOf) ?? todayISO(),
    followers,
    posts,
    hashtags,
    notionUrl: notion?.startsWith("https://") ? notion : undefined,
  };
}

export function cleanIdea(v: unknown, accountIds: Set<string>): Idea | null {
  if (!isRecord(v)) return null;
  const id = str(v.id).trim();
  const accountId = str(v.accountId);
  if (!id || !accountIds.has(accountId)) return null;

  const script: Record<string, unknown> = isRecord(v.script) ? v.script : {};

  const research: ResearchItem[] = [];
  for (const item of arr(v.research)) {
    if (!isRecord(item)) continue;
    const text = str(item.text).trim();
    if (!text) continue;
    research.push({
      id: str(item.id) || crypto.randomUUID(),
      kind: oneOf(RESEARCH_KINDS, item.kind, "inspiration"),
      text,
      url: httpUrl(item.url),
    });
  }

  const shots: Shot[] = [];
  for (const item of arr(v.shots)) {
    if (!isRecord(item)) continue;
    const text = str(item.text).trim();
    if (!text) continue;
    shots.push({ id: str(item.id) || crypto.randomUUID(), text, done: item.done === true });
  }

  const tags = [
    ...new Set(
      arr(v.tags)
        .filter((x): x is string => typeof x === "string")
        .map(normalizeTag)
        .filter(Boolean),
    ),
  ];

  return {
    id,
    accountId,
    title: str(v.title),
    hook: str(v.hook),
    platforms: [...new Set(arr(v.platforms).filter(isPlatform))],
    priority: oneOf(PRIORITIES, v.priority, "medium"),
    stage: oneOf(STAGES, v.stage, "idea"),
    tags,
    dueDate: day(v.dueDate),
    filmDate: day(v.filmDate),
    postDate: day(v.postDate),
    research,
    script: { hook: str(script.hook), main: str(script.main), cta: str(script.cta) },
    caption: str(v.caption),
    shots,
    format: str(v.format),
    sound: str(v.sound),
    referenceUrl: httpUrl(v.referenceUrl),
    why: str(v.why),
    createdBy: str(v.createdBy) || undefined,
    createdAt: str(v.createdAt) || new Date().toISOString(),
  };
}

export function cleanTask(v: unknown, accountIds: Set<string>): Task | null {
  if (!isRecord(v)) return null;
  const id = str(v.id).trim();
  const accountId = str(v.accountId);
  if (!id || !accountIds.has(accountId)) return null;
  return {
    id,
    accountId,
    title: str(v.title),
    details: str(v.details),
    assigneeId: str(v.assigneeId) || undefined,
    assignedBy: str(v.assignedBy) || undefined,
    assignedAt: str(v.assignedAt) || undefined,
    dueDate: day(v.dueDate),
    rescheduledAt: str(v.rescheduledAt) || undefined,
    done: v.done === true,
    doneAt: str(v.doneAt) || undefined,
    createdBy: str(v.createdBy) || undefined,
    createdAt: str(v.createdAt) || new Date().toISOString(),
  };
}

export function cleanEvent(v: unknown, accountIds: Set<string>): TeamEvent | null {
  if (!isRecord(v)) return null;
  const id = str(v.id).trim();
  const accountId = str(v.accountId) || undefined;
  const date = v.date;
  if (!id || !isDay(date) || (accountId && !accountIds.has(accountId))) return null;
  const start = time(v.start);
  const timeZone = str(v.timeZone);
  return {
    id,
    kind: oneOf(EVENT_KINDS, v.kind, "meeting"),
    title: str(v.title),
    accountId,
    date,
    start,
    end: start && time(v.end),
    timeZone: isTimeZone(timeZone) ? timeZone : "Europe/Madrid",
    weekly: v.weekly === true,
    until: day(v.until),
    skipped: [...new Set(arr(v.skipped).filter(isDay))],
    attendeeIds: [...new Set(arr(v.attendeeIds).map(str).filter(Boolean))],
    meetUrl: httpUrl(v.meetUrl),
    location: str(v.location),
    notes: str(v.notes),
    createdBy: str(v.createdBy) || undefined,
    createdAt: str(v.createdAt) || new Date().toISOString(),
  };
}

/* The client a lead became is kept even when it isn't known: it may simply not have loaded yet */
export function cleanLead(v: unknown): Lead | null {
  if (!isRecord(v)) return null;
  const id = str(v.id).trim();
  if (!id) return null;
  const value = optNum(v.value);
  const createdAt = str(v.createdAt) || new Date().toISOString();
  return {
    id,
    name: str(v.name),
    contact: str(v.contact),
    stage: oneOf(LEAD_STAGES, v.stage, "outreach"),
    value: value !== undefined && value >= 0 ? value : undefined,
    firstContact: day(v.firstContact),
    lastUpdate: Number.isNaN(Date.parse(str(v.lastUpdate))) ? createdAt : str(v.lastUpdate),
    nextAction: str(v.nextAction),
    nextActionDate: day(v.nextActionDate),
    notes: str(v.notes),
    accountId: str(v.accountId) || undefined,
    createdBy: str(v.createdBy) || undefined,
    createdAt,
  };
}

/* ---------- Export ---------- */

export function buildBackup(): BackupData {
  const { accounts, activeAccountId } = useAccountStore.getState();
  const { ideas, notes } = usePlannerStore.getState();
  const { available, tasks } = useTaskStore.getState();
  const calendar = useEventStore.getState();
  const pipeline = useLeadStore.getState();
  return {
    app: APP_ID,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    accounts,
    activeAccountId,
    ideas,
    notes,
    tasks: available ? tasks : undefined,
    events: calendar.available ? calendar.events : undefined,
    leads: pipeline.available ? pipeline.leads : undefined,
  };
}

export function downloadBackup() {
  const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `fresh-media-backup-${todayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Import ---------- */

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { kind: "error", error: "notJson" };
  }
  if (!isRecord(raw) || raw.app !== APP_ID) return { kind: "error", error: "notBackup" };
  if (typeof raw.version === "number" && raw.version > VERSION) {
    return { kind: "error", error: "newer" };
  }

  const accounts: Account[] = [];
  const ids = new Set<string>();
  for (const item of arr(raw.accounts)) {
    const account = cleanAccount(item);
    if (account && !ids.has(account.id)) {
      ids.add(account.id);
      accounts.push(account);
    }
  }
  if (accounts.length === 0) return { kind: "error", error: "empty" };

  const ideas = arr(raw.ideas)
    .map((i) => cleanIdea(i, ids))
    .filter((i): i is Idea => i !== null);

  const notes: Record<string, string> = {};
  if (isRecord(raw.notes)) {
    for (const [key, value] of Object.entries(raw.notes)) {
      if (ids.has(key) && typeof value === "string") notes[key] = value;
    }
  }

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks.map((x) => cleanTask(x, ids)).filter((x): x is Task => x !== null)
    : undefined;

  const events = Array.isArray(raw.events)
    ? raw.events.map((x) => cleanEvent(x, ids)).filter((x): x is TeamEvent => x !== null)
    : undefined;

  const leads = Array.isArray(raw.leads)
    ? raw.leads.map(cleanLead).filter((x): x is Lead => x !== null)
    : undefined;

  const active = str(raw.activeAccountId);
  return {
    kind: "ok",
    data: {
      app: APP_ID,
      version: VERSION,
      exportedAt: str(raw.exportedAt),
      accounts,
      activeAccountId: ids.has(active) ? active : accounts[0].id,
      ideas,
      notes,
      tasks,
      events,
      leads,
    },
  };
}

export function applyBackup(data: BackupData) {
  useAccountStore.setState({ accounts: data.accounts, activeAccountId: data.activeAccountId });
  usePlannerStore.setState({ ideas: data.ideas, notes: data.notes });
  /* An older backup has no tasks or events: keep the current ones of the accounts that remain */
  const ids = new Set(data.accounts.map((a) => a.id));
  useTaskStore.setState((s) =>
    s.available ? { tasks: data.tasks ?? s.tasks.filter((x) => ids.has(x.accountId)) } : s,
  );
  useEventStore.setState((s) =>
    s.available
      ? { events: data.events ?? s.events.filter((x) => !x.accountId || ids.has(x.accountId)) }
      : s,
  );
  useLeadStore.setState((s) => (s.available && data.leads ? { leads: data.leads } : s));
  useUiStore.setState({ selectedIdeaId: null });
}
