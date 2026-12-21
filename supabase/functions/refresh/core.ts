/* The refresh logic, with no knowledge of Supabase or Apify themselves.
   index.ts plugs the real database and the real Apify API into the two interfaces below,
   which also makes this file easy to test with fakes. */

import { mergePosts, normHandle, parseInstagramFiles } from "../_shared/instagram.ts";
import type { IgHandleData, Post } from "../_shared/instagram.ts";

/* ---------- Settings you may want to change ---------- */

export const APIFY_ACTOR = "apify~instagram-scraper";

/* How many of an account's newest posts each run fetches. The scheduled daily run needs fewer. */
export const POSTS_LIMIT = { manual: 30, schedule: 12 } as const;

/* Minutes before the same account can be refreshed again by hand (the schedule isn't limited) */
export const COOLDOWN_MINUTES = { manual: 60, schedule: 0 } as const;

const MAX_RUN_MINUTES = 45;
const STUCK_INGEST_MINUTES = 10;
const MAX_UPDATE_ATTEMPTS = 3;
const TIME_ZONE = "Europe/Madrid";

/* ---------- Shapes ---------- */

export type Trigger = "manual" | "schedule";
export type JobStatus = "running" | "ingesting" | "ingested" | "failed";
export type JobKind = "details" | "posts";

export interface AccountRow {
  id: string;
  data: unknown;
  updated_at: string;
}

export interface Job {
  id: string;
  platform: string;
  kind: JobKind;
  account_ids: string[];
  apify_run_id: string;
  status: JobStatus;
  source: Trigger;
  started_at: string;
}

export interface NewJob {
  platform: string;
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
  startRun(input: Record<string, unknown>): Promise<{ id: string }>;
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

/* The account's Instagram handle, or "" when it has none (or one that can't be an Instagram name) */
export function igHandle(data: unknown): string {
  if (!isObject(data) || !isObject(data.handles)) return "";
  const raw = data.handles.ig;
  const handle = typeof raw === "string" ? normHandle(raw) : "";
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : "";
}

/* ---------- Starting a refresh ---------- */

export interface StartResult {
  started: Array<{ kind: JobKind; accountIds: string[] }>;
  skipped: Array<{ accountId: string; reason: "no-handle" | "running" | "cooldown" }>;
  errors: string[];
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

  /* Accounts already being refreshed, or refreshed too recently */
  const cooldown = COOLDOWN_MINUTES[opts.trigger];
  const since = new Date(now.getTime() - cooldown * 60_000).toISOString();
  const recent = await store.listJobs(cooldown > 0 ? { since } : {});
  const running = new Set<string>();
  const cooling = new Set<string>();
  for (const job of recent) {
    if (job.platform !== "ig") continue;
    const active = job.status === "running" || job.status === "ingesting";
    for (const id of job.account_ids) {
      if (active) running.add(id);
      else if (cooldown > 0 && job.status !== "failed") cooling.add(id);
    }
  }

  const targets: Array<{ id: string; handle: string }> = [];
  for (const row of rows) {
    const handle = igHandle(row.data);
    if (!handle) result.skipped.push({ accountId: row.id, reason: "no-handle" });
    else if (running.has(row.id)) result.skipped.push({ accountId: row.id, reason: "running" });
    else if (cooling.has(row.id)) result.skipped.push({ accountId: row.id, reason: "cooldown" });
    else targets.push({ id: row.id, handle });
  }
  if (targets.length === 0) return result;

  const urls = targets.map((t) => `https://www.instagram.com/${t.handle}/`);
  const ids = targets.map((t) => t.id);
  const runs: Array<{ kind: JobKind; input: Record<string, unknown> }> = [
    { kind: "details", input: { directUrls: urls, resultsType: "details" } },
    {
      kind: "posts",
      input: {
        directUrls: urls,
        resultsType: "posts",
        resultsLimit: POSTS_LIMIT[opts.trigger],
        addParentData: false,
      },
    },
  ];

  /* One run for all profiles: followers come from "details", posts from "posts" */
  for (const { kind, input } of runs) {
    try {
      const run = await apify.startRun(input);
      await store.insertJob({
        platform: "ig",
        kind,
        account_ids: ids,
        apify_run_id: run.id,
        source: opts.trigger,
        requested_by: opts.userId,
      });
      result.started.push({ kind, accountIds: ids });
    } catch (e) {
      result.errors.push(`${kind}: ${message(e)}`);
    }
  }
  return result;
}

/* ---------- Collecting the results ---------- */

export interface AccountSummary {
  accountId: string;
  handle: string;
  followers?: number;
  added?: number;
  updated?: number;
  noPosts?: boolean;
}

export interface CheckResult {
  pending: number;
  ingested: number;
  failed: number;
}

/* The account with the new numbers in it, or null when the results change nothing */
function applyToAccount(
  data: unknown,
  d: IgHandleData,
  today: string,
): { next: Record<string, unknown>; added: number; updated: number } | null {
  if (!isObject(data)) return null;
  const hasFollowers = d.followers !== undefined;
  const hasPosts = d.own.length > 0;
  if (!hasFollowers && !hasPosts) return null;

  const followers = isObject(data.followers) ? data.followers : {};
  const posts = isObject(data.posts) ? data.posts : {};
  const existing = Array.isArray(posts.ig) ? (posts.ig as Post[]) : [];
  const known = new Set(existing.map((p) => p.id));
  const added = d.own.filter((p) => !known.has(p.id)).length;

  return {
    next: {
      ...data,
      followers: hasFollowers ? { ...followers, ig: d.followers } : followers,
      posts: { tt: [], yt: [], ...posts, ig: hasPosts ? mergePosts(existing, d.own) : existing },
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

async function ingest(deps: Deps, job: Job, datasetId: string, now: Date) {
  const { store, apify } = deps;
  const today = localDate(now);

  const items = await apify.getItems(datasetId);
  const parsed = parseInstagramFiles([items], today);
  if (parsed.kind === "error") throw new Error("The scraper returned nothing readable.");

  const accounts: AccountSummary[] = [];
  for (const row of await store.listAccounts(job.account_ids)) {
    const handle = igHandle(row.data);
    const d = parsed.data.handles.find((h) => h.handle === handle);
    if (!d) continue;

    const outcome: { added?: number; updated?: number } = {};
    await changeAccount(store, row.id, (data) => {
      const applied = applyToAccount(data, d, today);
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
      noPosts: d.sawNoItems && d.own.length === 0 && d.collabs.length === 0 ? true : undefined,
    });
  }
  return { accounts, issues: parsed.data.issues };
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
