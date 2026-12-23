/* The refresh logic, with no knowledge of Supabase or Apify themselves.
   index.ts plugs the real database and the real Apify API into the two interfaces below,
   which also makes this file easy to test with fakes. */

import {
  hashtagUrl,
  isPostUrl,
  mergePosts,
  normHandle,
  normTag,
  parseInstagramFiles,
  parseInstagramHashtags,
} from "../_shared/instagram.ts";
import type { HashtagPost, Post } from "../_shared/instagram.ts";
import { parseTikTokFiles, parseTikTokHashtags } from "../_shared/tiktok.ts";

/* ---------- Settings you may want to change ---------- */

/* The Apify Actor used for each platform ("~" separates owner and name in API paths) */
export const APIFY_ACTORS = {
  ig: "apify~instagram-scraper",
  tt: "clockworks~tiktok-scraper",
} as const;

export type Platform = keyof typeof APIFY_ACTORS;
const PLATFORMS: Platform[] = ["ig", "tt"];

/* Memory for each Apify run, in MB (a power of 2; the TikTok Actor needs at least 1024).
   Left alone, the Actors ask for up to 4096 each, and one refresh with hashtags on both platforms
   then goes just over the 16384 that Apify's free plan allows for everything running at once. */
const RUN_MEMORY_MB: Record<JobKind, number> = { details: 256, posts: 2048, hashtags: 2048 };

/* How many of an account's newest posts (or TikTok videos) each run fetches.
   The scheduled daily run needs fewer. */
export const POSTS_LIMIT = { manual: 30, schedule: 12 } as const;

/* Minutes before the same account can be refreshed again by hand (the schedule isn't limited) */
export const COOLDOWN_MINUTES = { manual: 60, schedule: 0 } as const;

/* Hashtags for Trending Topics: results fetched per tag on each platform, the most tags in one
   run, and how many results each tracked tag keeps per platform */
export const HASHTAG_LIMIT = { ig: 30, tt: 30 } as const;
const MAX_HASHTAGS = 10;

/* The weekdays (in Barcelona) on which the scheduled run fetches hashtags: 0 is Sunday, 1 is
   Monday... "daily" means every day. The Refresh button always fetches them. */
export const HASHTAG_DAYS: Record<Platform, "daily" | readonly number[]> = {
  ig: [1],
  tt: "daily",
};
const MAX_TAG_POSTS = 200;

/* Thumbnails: how many are made per check, and how they are split into calls to the thumbnails
   function. Supabase stops a function from calling others more than 30 times a minute. Whatever
   is left over gets another chance at the next refresh. */
const MAX_THUMBNAILS = 150;

/* A refresh by hand also looks up an Instagram account's most viewed posts that are too old for
   the newest ones above, if they have no thumbnail yet. Apify charges one result for each, and
   normally only once, because they then keep their thumbnail. */
const TOP_POSTS = 10;

const THUMBNAIL_BATCH = 6;
const THUMBNAIL_CALLS_AT_ONCE = 3;
const MAX_THUMBNAIL_CALLS = 28;
const MAX_THUMBNAIL_TRIES = 3; // for one batch

const MAX_RUN_MINUTES = 45;
const STUCK_INGEST_MINUTES = 10;
const MAX_UPDATE_ATTEMPTS = 3;
const TIME_ZONE = "Europe/Madrid";

/* Stands in for the Apify run id while a job waits for room on Apify. The job counts as running,
   and each check tries to start it. */
const WAITING = "waiting";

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
  apify_run_id?: string;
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
  /* running -> ingesting, if the job still has this run id. False when another check already
     took it (or, for a waiting job, already started it). */
  claimJob(id: string, runId: string): Promise<boolean>;
  patchJob(id: string, patch: JobPatch): Promise<void>;
}

export interface ApifyRun {
  status: string;
  defaultDatasetId: string;
}

export interface Apify {
  /* Throws ApifyBusyError when the account's other runs leave no room for this one */
  startRun(
    actor: string,
    input: Record<string, unknown>,
    memoryMb: number,
  ): Promise<{ id: string }>;
  getRun(id: string): Promise<ApifyRun | null>; // null when Apify no longer knows the run
  getItems(datasetId: string): Promise<unknown[]>;
}

export interface CoverSource {
  id: string; // the post's id
  urls: string[]; // where its cover can be downloaded, best first
}

export interface Deps {
  store: Store;
  apify: Apify;
  /* Copies covers to our own storage and returns the lasting link of each one that worked */
  saveCovers?: (items: CoverSource[]) => Promise<Record<string, string>>;
  /* Lets work continue after the answer has been sent */
  later?: (work: Promise<void>) => void;
  now?: () => Date;
}

/* Too much is running on Apify right now: the same run can start later */
export class ApifyBusyError extends Error {}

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

/* Whether this refresh fetches a platform's hashtags */
function hashtagsDue(platform: Platform, trigger: Trigger, now: Date): boolean {
  const days = HASHTAG_DAYS[platform];
  if (trigger === "manual" || days === "daily") return true;
  return days.includes(new Date(`${localDate(now)}T00:00:00Z`).getUTCDay());
}

/* Whether a post's cover is our own copy, and not a scraper link that stops working */
const hasThumbnail = (p: Post) =>
  Boolean(p.cover?.includes("/storage/v1/object/public/thumbnails/"));

/* A scraper's Instagram cover link that still works. Its "oe" part is the moment it expires. */
function workingCover(p: Post, now: Date): string | null {
  if (!p.cover || hasThumbnail(p)) return null;
  try {
    const expires = parseInt(new URL(p.cover).searchParams.get("oe") ?? "", 16) * 1000;
    return expires > now.getTime() ? p.cover : null;
  } catch {
    return null;
  }
}

/* Links to the account's top Instagram posts that need a thumbnail and can only get one by being
   looked up. The newest posts are left out, since the run fetches those anyway. */
function topPostsToLookUp(data: unknown, newest: number, now: Date): string[] {
  if (!isObject(data) || !isObject(data.posts) || !Array.isArray(data.posts.ig)) return [];
  const posts = data.posts.ig as Post[];
  const recent = new Set(
    [...posts]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, newest)
      .map((p) => p.id),
  );
  return [...posts]
    .filter((p) => p.views !== undefined)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, TOP_POSTS)
    .filter((p) => !recent.has(p.id) && !hasThumbnail(p) && !workingCover(p, now))
    .map((p) => p.url)
    .filter(isPostUrl);
}

/* The input for one run that covers several hashtags */
function hashtagInput(platform: Platform, tags: string[]): Record<string, unknown> {
  if (platform === "tt") return { hashtags: tags, resultsPerPage: HASHTAG_LIMIT.tt };
  return {
    directUrls: tags.map(hashtagUrl),
    resultsType: "posts",
    resultsLimit: HASHTAG_LIMIT.ig,
    addParentData: false,
  };
}

/* Everything one run needs, worked out from the accounts it covers. Null when they no longer have
   a handle or hashtag to look up. */
function runInput(
  platform: Platform,
  kind: JobKind,
  trigger: Trigger,
  rows: AccountRow[],
  now: Date,
): Record<string, unknown> | null {
  if (kind === "hashtags") {
    const tags = [...new Set(rows.flatMap((r) => trackedTags(r.data, platform)))];
    return tags.length > 0 ? hashtagInput(platform, tags.slice(0, MAX_HASHTAGS)) : null;
  }
  const handles = rows.map((r) => platformHandle(r.data, platform)).filter(Boolean);
  if (handles.length === 0) return null;
  const runs = runsFor(platform, handles, POSTS_LIMIT[trigger]);
  const input = runs.find((r) => r.kind === kind)?.input ?? null;
  if (input && platform === "ig" && kind === "posts" && trigger === "manual") {
    const older = rows.flatMap((r) => topPostsToLookUp(r.data, POSTS_LIMIT.manual, now));
    return { ...input, directUrls: [...(input.directUrls as string[]), ...new Set(older)] };
  }
  return input;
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

  /* Start one run and record it. When Apify has no room, the job is recorded as waiting. */
  const launch = async (platform: Platform, kind: JobKind, targets: AccountRow[]) => {
    const input = runInput(platform, kind, opts.trigger, targets, now);
    if (!input) return;
    const ids = targets.map((t) => t.id);
    try {
      let runId = WAITING;
      try {
        runId = (await apify.startRun(APIFY_ACTORS[platform], input, RUN_MEMORY_MB[kind])).id;
      } catch (e) {
        if (!(e instanceof ApifyBusyError)) throw e;
      }
      await store.insertJob({
        platform,
        kind,
        account_ids: ids,
        apify_run_id: runId,
        source: opts.trigger,
        requested_by: opts.userId,
      });
      result.started.push({ platform, kind, accountIds: ids });
    } catch (e) {
      result.errors.push(`${platform} ${kind}: ${message(e)}`);
    }
  };

  for (const platform of PLATFORMS) {
    const targets: AccountRow[] = [];
    for (const row of rows) {
      const handle = platformHandle(row.data, platform);
      const key = `${platform}|${row.id}`;
      if (!handle) result.skipped.push({ accountId: row.id, platform, reason: "no-handle" });
      else if (running.has(key))
        result.skipped.push({ accountId: row.id, platform, reason: "running" });
      else if (cooling.has(key))
        result.skipped.push({ accountId: row.id, platform, reason: "cooldown" });
      else targets.push(row);
    }
    /* TikTok has no separate run for "details": runInput has nothing to start there */
    await launch(platform, "details", targets);
    await launch(platform, "posts", targets);
  }

  /* Hashtags: one run per platform for every tag tracked by the accounts being refreshed */
  for (const platform of PLATFORMS) {
    if (!hashtagsDue(platform, opts.trigger, now)) continue;
    const targets = rows.filter((row) => {
      const key = `${platform}#|${row.id}`;
      return trackedTags(row.data, platform).length > 0 && !running.has(key) && !cooling.has(key);
    });
    await launch(platform, "hashtags", targets);
  }

  /* Cover links from earlier file imports are copied even when Apify can't run anything */
  const thumbnails = addThumbnails(
    deps,
    rows.map((r) => ({ accountId: r.id, platform: "ig", covers: new Map() })),
    now,
  ).catch((e) => console.error(`Thumbnails: ${message(e)}`));
  if (deps.later) deps.later(thumbnails);
  else await thumbnails;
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
  covers: Map<string, string[]>; // links to the posts' covers, by post id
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
      byHandle.set(h.handle, { followers: h.followers, own: h.own, covers: h.covers });
    }
    return { byHandle, issues: parsed.data.issues };
  }
  const parsed = parseInstagramFiles([items], today);
  if (parsed.kind === "error") throw new Error("The scraper returned nothing readable.");
  for (const h of parsed.data.handles) {
    byHandle.set(h.handle, {
      followers: h.followers,
      own: h.own,
      covers: h.covers,
      noPosts: h.sawNoItems && h.own.length === 0 && h.collabs.length === 0 ? true : undefined,
    });
  }
  return { byHandle, issues: parsed.data.issues };
}

/* What makes a hashtag result unique: its link, or its details when an import had no link */
const hashtagKey = (p: HashtagPost) =>
  p.url && p.url !== "#" ? p.url : `${p.platform}|${p.creator}|${p.date}|${p.views}`;

/* One platform's new hashtag results merged into the account's tracked tags (matched by link),
   or null when nothing changes. The other platform's results are kept as they are. */
function applyHashtags(
  data: unknown,
  platform: Platform,
  byTag: Map<string, HashtagPost[]>,
  today: string,
): { next: Record<string, unknown>; tags: number; added: number } | null {
  if (!isObject(data) || !Array.isArray(data.hashtags)) return null;
  let tags = 0;
  let added = 0;
  const hashtags = data.hashtags.map((h) => {
    if (!isObject(h) || h.paused === true || typeof h.tag !== "string") return h;
    if (!Array.isArray(h.platforms) || !h.platforms.includes(platform)) return h;
    const fresh = byTag.get(normTag(h.tag));
    if (!fresh || fresh.length === 0) return h;

    const existing = Array.isArray(h.posts) ? (h.posts as HashtagPost[]) : [];
    const others = existing.filter((p) => p.platform !== platform);
    const byKey = new Map(
      existing.filter((p) => p.platform === platform).map((p) => [hashtagKey(p), p] as const),
    );
    for (const p of fresh) {
      if (!byKey.has(hashtagKey(p))) added += 1;
      byKey.set(hashtagKey(p), p);
    }
    tags += 1;
    const newestFirst = (a: HashtagPost, b: HashtagPost) => b.date.localeCompare(a.date);
    const kept = [...byKey.values()].sort(newestFirst).slice(0, MAX_TAG_POSTS);
    return { ...h, posts: [...others, ...kept].sort(newestFirst) };
  });
  if (tags === 0) return null;
  return { next: { ...data, hashtags, dataAsOf: today }, tags, added };
}

async function ingestHashtags(deps: Deps, job: Job, items: unknown[], today: string) {
  const byTag =
    job.platform === "tt"
      ? parseTikTokHashtags(items, today)
      : parseInstagramHashtags(items, today);
  const accounts: AccountSummary[] = [];
  for (const row of await deps.store.listAccounts(job.account_ids)) {
    const outcome: { tags?: number; added?: number } = {};
    await changeAccount(deps.store, row.id, (data) => {
      const applied = applyHashtags(data, job.platform, byTag, today);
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

/* ---------- Thumbnails ---------- */

/* Covers found while saving results, for one account and platform */
interface FoundCovers {
  accountId: string;
  platform: Platform;
  covers: Map<string, string[]>;
}

/* The account's posts on a platform that have no thumbnail yet but do have a cover link: a new
   one, or one saved by an earlier file import that still works */
function postsToCover(
  data: unknown,
  found: FoundCovers,
  now: Date,
): Array<{ post: Post; urls: string[] }> {
  if (!isObject(data) || !isObject(data.posts)) return [];
  const posts = data.posts[found.platform];
  if (!Array.isArray(posts)) return [];
  return (
    (posts as Post[])
      .filter((p) => !hasThumbnail(p))
      .map((post) => {
        const old = workingCover(post, now);
        return { post, urls: found.covers.get(post.id) ?? (old ? [old] : []) };
      })
      /* With an expired link there may still be a copy in storage that was never linked */
      .filter(({ post, urls }) => urls.length > 0 || Boolean(post.cover))
  );
}

/* Runs after the numbers are saved, so a problem here never costs any data: the posts simply
   stay without a thumbnail until the next refresh. */
async function addThumbnails(deps: Deps, all: FoundCovers[], now: Date): Promise<void> {
  const { store, saveCovers } = deps;
  if (!saveCovers || all.length === 0) return;

  const rows = await store.listAccounts([...new Set(all.map((f) => f.accountId))]);
  const dataOf = new Map(rows.map((r) => [r.id, r.data] as const));
  const wanted = new Map<string, CoverSource & { date: string }>();
  for (const found of all) {
    for (const { post, urls } of postsToCover(dataOf.get(found.accountId), found, now)) {
      wanted.set(post.id, { id: post.id, urls, date: post.date });
    }
  }
  const items = [...wanted.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_THUMBNAILS)
    .map(({ id, urls }) => ({ id, urls }));
  if (items.length === 0) return;

  const batches: Array<{ items: CoverSource[]; tries: number }> = [];
  for (let i = 0; i < items.length; i += THUMBNAIL_BATCH) {
    batches.push({ items: items.slice(i, i + THUMBNAIL_BATCH), tries: 0 });
  }
  const saved = new Map<string, string>();
  let calls = 0;
  const worker = async () => {
    while (calls < MAX_THUMBNAIL_CALLS) {
      const batch = batches.shift();
      if (!batch) return;
      calls += 1;
      try {
        for (const [id, url] of Object.entries(await saveCovers(batch.items))) saved.set(id, url);
      } catch (e) {
        /* Supabase stops a function that has used up its processing time, even when some images of
           the batch are already stored. Trying again picks those up and makes the rest. */
        console.error(`Thumbnails: ${message(e)}`);
        batch.tries += 1;
        if (batch.tries < MAX_THUMBNAIL_TRIES) batches.push(batch);
      }
    }
  };
  await Promise.all(Array.from({ length: THUMBNAIL_CALLS_AT_ONCE }, worker));
  console.log(`Thumbnails: ${saved.size} of ${items.length} saved.`);
  if (saved.size === 0) return;

  /* One save per account, even when several of its platforms got thumbnails */
  for (const id of dataOf.keys()) {
    const mine = all.filter((f) => f.accountId === id);
    try {
      await changeAccount(store, id, (data) => {
        const ready = new Set(
          mine
            .flatMap((f) => postsToCover(data, f, now).map(({ post }) => post.id))
            .filter((id) => saved.has(id)),
        );
        if (ready.size === 0 || !isObject(data) || !isObject(data.posts)) return null;
        const posts = { ...data.posts };
        for (const { platform } of mine) {
          posts[platform] = (posts[platform] as Post[]).map((p) =>
            ready.has(p.id) ? { ...p, cover: saved.get(p.id) } : p,
          );
        }
        return { ...data, posts };
      });
    } catch (e) {
      console.error(`Thumbnails: ${message(e)}`);
    }
  }
}

async function ingest(
  deps: Deps,
  job: Job,
  datasetId: string,
  now: Date,
  foundCovers: FoundCovers[],
) {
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
    if (d.covers.size > 0) {
      foundCovers.push({ accountId: row.id, platform: job.platform, covers: d.covers });
    }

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

/* Try to start a job that was waiting for room on Apify. It is claimed first, so two checks at the
   same time can't start (and pay for) the same run twice. */
async function startWaiting(deps: Deps, job: Job, now: Date): Promise<void> {
  const { store, apify } = deps;
  if (!(await store.claimJob(job.id, WAITING))) return; // another check is starting it
  const input = runInput(
    job.platform,
    job.kind,
    job.source,
    await store.listAccounts(job.account_ids),
    now,
  );
  if (!input) throw new Error("There is nothing left to refresh.");
  try {
    const actor = APIFY_ACTORS[job.platform];
    const run = await apify.startRun(actor, input, RUN_MEMORY_MB[job.kind]);
    await store.patchJob(job.id, { status: "running", apify_run_id: run.id });
  } catch (e) {
    if (!(e instanceof ApifyBusyError)) throw e;
    await store.patchJob(job.id, { status: "running" });
  }
}

export async function checkJobs(deps: Deps): Promise<CheckResult> {
  const { store, apify } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const out: CheckResult = { pending: 0, ingested: 0, failed: 0 };
  const foundCovers: FoundCovers[] = [];

  const fail = (job: Job, reason: string) =>
    store.patchJob(job.id, { status: "failed", finished_at: now.toISOString(), error: reason });

  const active = (await store.listJobs({})).filter(
    (j) => j.status === "running" || j.status === "ingesting",
  );

  /* Finished runs first, so the jobs waiting for room on Apify are tried after them */
  const isWaiting = (j: Job) => j.status === "running" && j.apify_run_id === WAITING;
  for (const job of active.filter((j) => !isWaiting(j))) {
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
        claimed = await store.claimJob(job.id, job.apify_run_id);
        if (!claimed) {
          out.pending++; // another check is saving it
          continue;
        }
        const summary = await ingest(deps, job, run.defaultDatasetId, now, foundCovers);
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

  for (const job of active.filter(isWaiting)) {
    const ageMinutes = (now.getTime() - Date.parse(job.started_at)) / 60_000;
    try {
      if (ageMinutes > MAX_RUN_MINUTES) throw new Error("Apify had no room to run this.");
      await startWaiting(deps, job, now);
      out.pending++;
    } catch (e) {
      await fail(job, message(e));
      out.failed++;
    }
  }

  const thumbnails = addThumbnails(deps, foundCovers, now).catch((e) =>
    console.error(`Thumbnails: ${message(e)}`),
  );
  if (deps.later) deps.later(thumbnails);
  else await thumbnails;
  return out;
}
