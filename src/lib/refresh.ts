import { FunctionsHttpError } from "@supabase/supabase-js";
import { syncNow } from "@/lib/cloud";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import {
  isActiveJob,
  useRefreshStore,
  type RefreshJob,
  type RefreshNotice,
} from "@/store/useRefreshStore";

/* How the Refresh button talks to the "refresh" Edge Function
   - A click sends { action: "start", accountId }. The function starts the Apify runs and
     records them in the refresh_jobs table.
   - While any job is running, this page reads refresh_jobs every few seconds, and every
     other round also asks the function to "check", so finished runs are saved right away
     instead of waiting for the scheduler.
   - When a job finishes, the account rows are pulled at once, so the new numbers appear
     without waiting for the normal 30-second sync. */

const WATCH_DELAY = 5_000; // between progress checks while jobs are running
const MAX_WATCH_MS = 50 * 60_000; // give up watching after this long (the function fails stuck jobs)
const JOBS_FRESH_MS = 60_000; // re-read the job list at most this often when nothing runs
const HISTORY_DAYS = 30;

const JOB_COLUMNS = "id, kind, account_ids, status, source, started_at, finished_at, error";

type SkipReason = "no-handle" | "running" | "cooldown";

interface StartResult {
  started?: Array<{ platform?: string; kind: string; accountIds: string[] }>;
  skipped?: Array<{ accountId: string; platform?: string; reason: SkipReason }>;
  errors?: string[];
}

let watching = false;
let loading: Promise<void> | null = null;

const signedIn = () => Boolean(supabase && useAuthStore.getState().session);

function setNotice(accountId: string, notice: RefreshNotice | undefined) {
  useRefreshStore.setState((s) => ({ notices: { ...s.notices, [accountId]: notice } }));
}

function setStarting(accountId: string, on: boolean) {
  useRefreshStore.setState((s) => ({ starting: { ...s.starting, [accountId]: on } }));
}

/* The function's own error text when it sent one, otherwise the network error */
async function errorText(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body: unknown = await (error.context as Response).json();
      if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
        return body.error;
      }
    } catch {
      /* not JSON */
    }
  }
  return error instanceof Error ? error.message : String(error);
}

async function callFunction(body: Record<string, unknown>): Promise<unknown> {
  if (!supabase) throw new Error("The dashboard isn't connected to its database.");
  const { data, error } = await supabase.functions.invoke("refresh", { body });
  if (error) throw new Error(await errorText(error));
  return data;
}

/* Read recent jobs. Returns quietly on failure: the next round tries again. */
async function readJobs(): Promise<void> {
  if (!supabase || !signedIn()) return;
  const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("refresh_jobs")
    .select(JOB_COLUMNS)
    .gte("started_at", since)
    .order("started_at", { ascending: false })
    .limit(200);
  if (error) return;

  const jobs = (data ?? []) as RefreshJob[];
  const before = new Map(useRefreshStore.getState().jobs.map((j) => [j.id, j.status]));
  useRefreshStore.setState({ jobs, loadedAt: Date.now() });

  /* A job we saw running has just been saved: fetch the new numbers now */
  const justSaved = jobs.some(
    (j) => j.status === "ingested" && before.has(j.id) && before.get(j.id) !== "ingested",
  );
  if (justSaved) syncNow();
}

function loadJobs(): Promise<void> {
  loading ??= readJobs().finally(() => {
    loading = null;
  });
  return loading;
}

/* Follow running jobs until they are done */
function watch() {
  if (watching) return;
  watching = true;
  const startedAt = Date.now();
  let round = 0;

  const step = async () => {
    round += 1;
    if (round % 2 === 0) {
      try {
        await callFunction({ action: "check" });
      } catch {
        /* the next round tries again */
      }
    }
    await loadJobs();

    const active = useRefreshStore.getState().jobs.some(isActiveJob);
    if (active && signedIn() && Date.now() - startedAt < MAX_WATCH_MS) {
      window.setTimeout(() => void step(), WATCH_DELAY);
    } else {
      watching = false;
    }
  };
  window.setTimeout(() => void step(), WATCH_DELAY);
}

/* Read the job list if it is old, and follow any job that is still running.
   Pages call this when they open and once a minute. */
export async function refreshJobsIfStale(): Promise<void> {
  const { loadedAt } = useRefreshStore.getState();
  if (Date.now() - loadedAt >= JOBS_FRESH_MS) await loadJobs();
  if (useRefreshStore.getState().jobs.some(isActiveJob)) watch();
}

/* The Refresh button */
export async function refreshAccount(accountId: string): Promise<void> {
  if (useRefreshStore.getState().starting[accountId]) return;
  setStarting(accountId, true);
  setNotice(accountId, undefined);
  try {
    const result = (await callFunction({ action: "start", accountId })) as StartResult;
    const errors = result.errors ?? [];
    const started = (result.started ?? []).some((s) => s.accountIds.includes(accountId));
    /* Each platform reports its own skip. They only matter when nothing started at all. */
    const reasons = new Set(
      (result.skipped ?? []).filter((s) => s.accountId === accountId).map((s) => s.reason),
    );

    if (errors.length > 0) setNotice(accountId, { kind: "error", text: errors.join(" ") });
    else if (!started && reasons.has("running")) {
      /* someone else's refresh is already under way, so we simply follow it */
    } else if (!started && reasons.has("cooldown")) setNotice(accountId, { kind: "cooldown" });
    else if (!started && reasons.has("no-handle")) setNotice(accountId, { kind: "noHandle" });

    await loadJobs();
    if (useRefreshStore.getState().jobs.some(isActiveJob)) watch();
  } catch (e) {
    setNotice(accountId, { kind: "error", text: e instanceof Error ? e.message : String(e) });
  } finally {
    setStarting(accountId, false);
  }
}

/* What the page shows for one account */
export interface AccountRefreshState {
  running: boolean;
  lastSaved: string | null; // finished_at of the newest saved job
  lastFailed: RefreshJob | null; // set when the newest finished job failed
}

export function accountRefreshState(jobs: RefreshJob[], accountId: string): AccountRefreshState {
  const mine = jobs.filter((j) => j.account_ids.includes(accountId)); // newest first
  const running = mine.some(isActiveJob);
  const saved = mine.find((j) => j.status === "ingested" && j.finished_at);
  const lastDone = mine.find((j) => !isActiveJob(j));
  return {
    running,
    lastSaved: saved?.finished_at ?? null,
    lastFailed: lastDone?.status === "failed" ? lastDone : null,
  };
}
