/* The refresh logic, with no knowledge of Supabase or Apify themselves.
   index.ts plugs the real database and the real Apify API into the two interfaces below,
   which also makes this file easy to test with fakes. */

import { mergePosts, normHandle, parseInstagramFiles } from "../_shared/instagram.ts";
import type { Post } from "../_shared/instagram.ts";
import { normTag, parseTikTokFiles, parseTikTokHashtags } from "../_shared/tiktok.ts";
import type { HashtagPost } from "../_shared/tiktok.ts";

/* ---------- Settings you may want to change ---------- */

/* The Apify Actor used for each platform ("~" separates owner and name in API paths) */
export const APIFY_ACTORS = {
  ig: "apify~instagram-scraper",
  tt: "clockworks~tiktok-scraper",
} as const;

export type Platform = keyof typeof APIFY_ACTORS;
const PLATFORMS: Platform[] = ["ig", "tt"];

/* How many of an account's newest posts (or TikTok videos) each run fetches.
   The scheduled daily run needs fewer. */
export const POSTS_LIMIT = { manual: 30, schedule: 12 } as const;

/* Minutes before the same account can be refreshed again by hand (the schedule isn't limited) */
export const COOLDOWN_MINUTES = { manual: 60, schedule: 0 } as const;

/* TikTok hashtags for Trending Topics: videos fetched per tag, the most tags in one run,
   and how many results each tracked tag keeps */
export const HASHTAG_LIMIT = 30;
const MAX_HASHTAGS = 10;
const MAX_TAG_POSTS = 200;

const MAX_RUN_MINUTES = 45;
const STUCK_INGEST_MINUTES = 10;
const MAX_UPDATE_ATTEMPTS = 3;
const TIME_ZONE = "Europe/Madrid";

/* ---------- Shapes ---------- */

export type Trigger = "manual" | "schedule";
export type JobStatus = "running" | "ingesting" | "ingested" | "failed";
export type JobKind = "details" | "posts" | "hashtags";

export interface AccountRow {
  id: string;
  data: unknown;
  updated_at: string;
}

export interface Job {
  id: string;
  platform: Platform;
  kind: JobKind;
  account_ids: string[];
  apify_run_id: string;
  status: JobStatus;
  source: Trigger;
  started_at: string;
}

export interface NewJob {
  platform: Platform;
  kind: JobKind;
  account_ids: string[];
  apify_run_id: string;
  source: Trigger;
  requested_by: string | null;
}

export interface JobPatch {
  status?: JobStatus;
  finished_at?: string;
  error?: string | null;
  summary?: unknown;
}

export interface Store {
  listAccounts(ids?: string[]): Promise<AccountRow[]>;
  /* Saves only if the row is still at expectedUpdatedAt. False means someone changed it first. */
  updateAccount(id: string, expectedUpdatedAt: string, data: unknown): Promise<boolean>;
  /* Jobs that are still active, plus jobs started at or after `since` when it is given */
  listJobs(query: { since?: string }): Promise<Job[]>;
  insertJob(job: NewJob): Promise<void>;
  /* running -> ingesting. False when another check already took it. */
  claimJob(id: string): Promise<boolean>;
  patchJob(id: string, patch: JobPatch): Promise<void>;
}

export interface ApifyRun {
  status: string;
  defaultDatasetId: string;
}

export interface Apify {
  startRun(actor: string, input: Record<string, unknown>): Promise<{ id: string }>;
  getRun(id: string): Promise<ApifyRun | null>; // null when Apify no longer knows the run
  getItems(datasetId: string): Promise<unknown[]>;
}

export interface Deps {
  store: Store;
  apify: Apify;
  now?: () => Date;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/* ---------- Small helpers ---------- */

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* Today's date in Barcelona, as YYYY-MM-DD */
export function localDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/* The account's handle on a platform, or "" when it has none (or one that can't be a username).
   Instagram and TikTok both allow letters, digits, dots and underscores. */
export function platformHandle(data: unknown, platform: Platform): string {
  if (!isObject(data) || !isObject(data.handles)) return "";
  const raw = data.handles[platform];
  const handle = typeof raw === "string" ? normHandle(raw) : "";
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : "";
}

/* ---------- Starting a refresh ---------- */

export interface StartResult {
  started: Array<{ platform: Platform; kind: JobKind; accountIds: string[] }>;
  skipped: Array<{
    accountId: string;
    platform: Platform;
    reason: "no-handle" | "running" | "cooldown";
  }>;
  errors: string[];
}

/* The Apify runs one refresh needs on a platform, for all its profiles at once */
function runsFor(
  platform: Platform,
  handles: string[],
  limit: number,
): Array<{ kind: JobKind; input: Record<string, unknown> }> {
  if (platform === "tt") {
    /* One run gives both: every video carries the author's follower count */
    return [
      {
        kind: "posts",
        input: {
          profiles: handles,
          resultsPerPage: limit,
          profileScrapeSections: ["videos"],
          profileSorting: "latest",
        },
      },
    ];
  }
  const urls = handles.map((h) => `https://www.instagram.com/${h}/`);
  /* Followers come from "details", posts from "posts" */
  return [
    { kind: "details", input: { directUrls: urls, resultsType: "details" } },
    {
      kind: "posts",
      input: { directUrls: urls, resultsType: "posts", resultsLimit: limit, addParentData: false },
    },
  ];
}

export async function startRefresh(
  deps: Deps,
  opts: { accountId?: string; trigger: Trigger; userId: string | null },
): Promise<StartResult> {
  const { store, apify } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const result: StartResult = { started: [], skipped: [], errors: [] };

  const rows = await store.listAccounts(opts.accountId ? [opts.accountId] : undefined);
  if (opts.accountId && rows.length === 0) throw new HttpError(404, "That account doesn't exist.");

  /* Accounts already being refreshed, or refreshed too recently, per platform */
  const cooldown = COOLDOWN_MINUTES[opts.trigger];
  const since = new Date(now.getTime() - cooldown * 60_000).toISOString();
  const recent = await store.listJobs(cooldown > 0 ? { since } : {});
  const running = new Set<string>();
  const cooling = new Set<string>();
  for (const job of recent) {
    const active = job.status === "running" || job.status === "ingesting";
    for (const id of job.account_ids) {
      const key = `${job.platform}${job.kind === "hashtags" ? "#" : ""}|${id}`;
      if (active) running.add(key);
      else if (cooldown > 0 && job.status !== "failed") cooling.add(key);
    }
  }

  for (const platform of PLATFORMS) {
    const targets: Array<{ id: string; handle: string }> = [];
    for (const row of rows) {
      const handle = platformHandle(row.data, platform);
      const key = `${platform}|${row.id}`;
      if (!handle) result.skipped.push({ accountId: row.id, platform, reason: "no-handle" });
      else if (running.has(key))
        result.skipped.push({ accountId: row.id, platform, reason: "running" });
      else if (cooling.has(key))
        result.skipped.push({ accountId: row.id, platform, reason: "cooldown" });
      else targets.push({ id: row.id, handle });
    }
    if (targets.length === 0) continue;

    const ids = targets.map((t) => t.id);
    const runs = runsFor(
      platform,
      targets.map((t) => t.handle),
      POSTS_LIMIT[opts.trigger],
    );
    for (const { kind, input } of runs) {
      try {
        const run = await apify.startRun(APIFY_ACTORS[platform], input);
        await store.insertJob({
          platform,
          kind,
          account_ids: ids,
          apify_run_id: run.id,
          source: opts.trigger,
          requested_by: opts.userId,
        });
        result.started.push({ platform, kind, accountIds: ids });
      } catch (e) {
        result.errors.push(`${platform} ${kind}: ${message(e)}`);
      }
    }
  }

  /* TikTok hashtags: one run for every tag tracked by the accounts being refreshed */
  const tagTargets: Array<{ id: string; tags: string[] }> = [];
  for (const row of rows) {
    const tags = trackedTags(row.data, "tt");
    const key = `tt#|${row.id}`;
    if (tags.length > 0 && !running.has(key) && !cooling.has(key)) {
      tagTargets.push({ id: row.id, tags });
    }
  }
  const allTags = [...new Set(tagTargets.flatMap((t) => t.tags))].slice(0, MAX_HASHTAGS);
  if (allTags.length > 0) {
    const ids = tagTargets.map((t) => t.id);
    try {
      const run = await apify.startRun(APIFY_ACTORS.tt, {
        hashtags: allTags,
        resultsPerPage: HASHTAG_LIMIT,
      });
      await store.insertJob({
        platform: "tt",
        kind: "hashtags",
        account_ids: ids,
        apify_run_id: run.id,
        source: opts.trigger,
        requested_by: opts.userId,
      });
      result.started.push({ platform: "tt", kind: "hashtags", accountIds: ids });
    } catch (e) {
      result.errors.push(`tt hashtags: ${message(e)}`);
    }
  }
  return result;
}

/* The account's active tracked hashtags on a platform, normalized */
function trackedTags(data: unknown, platform: Platform): string[] {
  if (!isObject(data) || !Array.isArray(data.hashtags)) return [];
  const tags: string[] = [];
  for (const h of data.hashtags) {
    if (!isObject(h) || h.paused === true || typeof h.tag !== "string") continue;
    if (!Array.isArray(h.platforms) || !h.platforms.includes(platform)) continue;
    const tag = normTag(h.tag);
    if (tag) tags.push(tag);
  }
  return tags;
}

/* ---------- Collecting the results ---------- */

export interface AccountSummary {
  accountId: string;
  handle: string;
  followers?: number;
  added?: number;
  updated?: number;
  noPosts?: boolean;
  hashtags?: number; // tracked hashtags that got new results
}

export interface CheckResult {
  pending: number;
  ingested: number;
  failed: number;
}

/* What one scraper run found for one profile, whatever the platform */
interface Found {
  followers?: number;
  own: Post[]; // only the account's own posts: no Instagram collabs, no TikTok ads
}

/* The account with the new numbers in it, or null when the results change nothing */
function applyToAccount(
  data: unknown,
  platform: Platform,
  d: Found,
  today: string,
): { next: Record<string, unknown>; added: number; updated: number } | null {
  if (!isObject(data)) return null;
  const hasFollowers = d.followers !== undefined;
  const hasPosts = d.own.length > 0;
  if (!hasFollowers && !hasPosts) return null;

  const followers = isObject(data.followers) ? data.followers : {};
  const posts = isObject(data.posts) ? data.posts : {};
  const existing = Array.isArray(posts[platform]) ? (posts[platform] as Post[]) : [];
  const known = new Set(existing.map((p) => p.id));
  const added = d.own.filter((p) => !known.has(p.id)).length;

  return {
    next: {
      ...data,
      followers: hasFollowers ? { ...followers, [platform]: d.followers } : followers,
      posts: {
        tt: [],
        ig: [],
        yt: [],
        ...posts,
        [platform]: hasPosts ? mergePosts(existing, d.own) : existing,
      },
      dataAsOf: today,
    },
    added,
    updated: d.own.length - added,
  };
}

/* Read the account, change it, save only if nobody else changed it in between; otherwise start over */
async function changeAccount(
  store: Store,
  id: string,
  change: (data: unknown) => Record<string, unknown> | null,
): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt++) {
    const [row] = await store.listAccounts([id]);
    if (!row) return false;
    const next = change(row.data);
    if (!next) return false;
    if (await store.updateAccount(id, row.updated_at, next)) return true;
  }
  throw new Error("The account kept changing while the results were saved.");
}

/* The run's results by profile handle, plus anything odd noticed while reading them */
function parseRun(
  platform: Platform,
  items: unknown[],
  today: string,
): { byHandle: Map<string, Found & { noPosts?: boolean }>; issues: unknown } {
  const byHandle = new Map<string, Found & { noPosts?: boolean }>();
  if (platform === "tt") {
    const parsed = parseTikTokFiles([items], today);
    if (parsed.kind === "error") throw new Error("The scraper returned nothing readable.");
    for (const h of parsed.data.handles) {
      byHandle.set(h.handle, { followers: h.followers, own: h.own });
    }
    return { byHandle, issues: parsed.data.issues };
  }
  const parsed = parseInstagramFiles([items], today);
  if (parsed.kind === "error") throw new Error("The scraper returned nothing readable.");
  for (const h of parsed.data.handles) {
    byHandle.set(h.handle, {
      followers: h.followers,
      own: h.own,
      noPosts: h.sawNoItems && h.own.length === 0 && h.collabs.length === 0 ? true : undefined,
    });
  }
  return { byHandle, issues: parsed.data.issues };
}

/* New hashtag results merged into the account's tracked tags (matched by video link),
   or null when nothing changes */
function applyHashtags(
  data: unknown,
  byTag: Map<string, HashtagPost[]>,
  today: string,
): { next: Record<string, unknown>; tags: number; added: number } | null {
  if (!isObject(data) || !Array.isArray(data.hashtags)) return null;
  let tags = 0;
  let added = 0;
  const hashtags = data.hashtags.map((h) => {
    if (!isObject(h) || h.paused === true || typeof h.tag !== "string") return h;
    if (!Array.isArray(h.platforms) || !h.platforms.includes("tt")) return h;
    const fresh = byTag.get(normTag(h.tag));
    if (!fresh || fresh.length === 0) return h;

    const existing = Array.isArray(h.posts) ? (h.posts as HashtagPost[]) : [];
    const byUrl = new Map(existing.map((p) => [p.url, p] as const));
    for (const p of fresh) {
      if (!byUrl.has(p.url)) added += 1;
      byUrl.set(p.url, p);
    }
    tags += 1;
    const posts = [...byUrl.values()]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAX_TAG_POSTS);
    return { ...h, posts };
  });
  if (tags === 0) return null;
  return { next: { ...data, hashtags, dataAsOf: today }, tags, added };
}

async function ingestHashtags(deps: Deps, job: Job, items: unknown[], today: string) {
  const byTag = parseTikTokHashtags(items, today);
  const accounts: AccountSummary[] = [];
  for (const row of await deps.store.listAccounts(job.account_ids)) {
    const outcome: { tags?: number; added?: number } = {};
    await changeAccount(deps.store, row.id, (data) => {
      const applied = applyHashtags(data, byTag, today);
      if (!applied) return null;
      outcome.tags = applied.tags;
      outcome.added = applied.added;
      return applied.next;
    });
    if (outcome.tags) {
      accounts.push({
        accountId: row.id,
        handle: "",
        hashtags: outcome.tags,
        added: outcome.added,
      });
    }
  }
  return { accounts, issues: { tags: [...byTag.keys()] } };
}

async function ingest(deps: Deps, job: Job, datasetId: string, now: Date) {
  const { store, apify } = deps;
  const today = localDate(now);

  const items = await apify.getItems(datasetId);
  if (job.kind === "hashtags") return ingestHashtags(deps, job, items, today);
  const { byHandle, issues } = parseRun(job.platform, items, today);

  const accounts: AccountSummary[] = [];
  for (const row of await store.listAccounts(job.account_ids)) {
    const handle = platformHandle(row.data, job.platform);
    const d = byHandle.get(handle);
    if (!handle || !d) continue;

    const outcome: { added?: number; updated?: number } = {};
    await changeAccount(store, row.id, (data) => {
      const applied = applyToAccount(data, job.platform, d, today);
      if (!applied) return null;
      outcome.added = applied.added;
      outcome.updated = applied.updated;
      return applied.next;
    });

    accounts.push({
      accountId: row.id,
      handle,
      followers: d.followers,
      added: outcome.added,
      updated: outcome.updated,
      noPosts: d.noPosts,
    });
  }
  return { accounts, issues };
}

export async function checkJobs(deps: Deps): Promise<CheckResult> {
  const { store, apify } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const out: CheckResult = { pending: 0, ingested: 0, failed: 0 };

  const fail = (job: Job, reason: string) =>
    store.patchJob(job.id, { status: "failed", finished_at: now.toISOString(), error: reason });

  const active = (await store.listJobs({})).filter(
    (j) => j.status === "running" || j.status === "ingesting",
  );

  for (const job of active) {
    const ageMinutes = (now.getTime() - Date.parse(job.started_at)) / 60_000;
    let claimed = false;
    try {
      if (job.status === "ingesting") {
        if (ageMinutes > MAX_RUN_MINUTES + STUCK_INGEST_MINUTES) {
          await fail(job, "Saving the results was interrupted.");
          out.failed++;
        } else out.pending++;
        continue;
      }

      const run = await apify.getRun(job.apify_run_id);
      if (!run) {
        await fail(job, "Apify no longer has this run.");
        out.failed++;
      } else if (run.status === "SUCCEEDED") {
        claimed = await store.claimJob(job.id);
        if (!claimed) {
          out.pending++; // another check is saving it
          continue;
        }
        const summary = await ingest(deps, job, run.defaultDatasetId, now);
        await store.patchJob(job.id, {
          status: "ingested",
          finished_at: now.toISOString(),
          error: null,
          summary,
        });
        out.ingested++;
      } else if (["FAILED", "ABORTED", "TIMED-OUT"].includes(run.status)) {
        await fail(job, `The scraper run ${run.status.toLowerCase()}.`);
        out.failed++;
      } else if (ageMinutes > MAX_RUN_MINUTES) {
        await fail(job, "The scraper took too long.");
        out.failed++;
      } else out.pending++;
    } catch (e) {
      if (claimed) {
        await fail(job, message(e));
        out.failed++;
      } else {
        out.pending++; // a hiccup talking to Apify: look again on the next check
      }
    }
  }
  return out;
}
