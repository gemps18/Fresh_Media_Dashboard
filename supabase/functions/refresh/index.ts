/* The "refresh" Edge Function: starts Instagram and TikTok scraper runs on Apify
   and saves their results.

   POST { "action": "start", "accountId": "..." }  starts a refresh (accountId is optional: all accounts)
   POST { "action": "check" }                      looks at running jobs and saves finished ones

   Who may call it:
   - a signed-in teammate (the dashboard sends their login)
   - the scheduler, which sends the CRON_SECRET in an x-cron-secret header

   Secrets to set in Supabase (Edge Functions > Secrets): APIFY_TOKEN and CRON_SECRET. */

import { createClient } from "npm:@supabase/supabase-js@2";
import { ApifyBusyError, HttpError, checkJobs, startRefresh } from "./core.ts";
import type { AccountRow, Apify, CoverSource, Job, JobPatch, NewJob, Store } from "./core.ts";

/* Supabase's own global: keeps the function alive until the work is done */
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void } | undefined;

/* The most one scraper run may cost, in US dollars: a safety net against surprises */
const MAX_RUN_COST_USD = 2;
const APIFY_BASE = "https://api.apify.com/v2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/* ---------- The database ---------- */

type Db = ReturnType<typeof createClient>;

/* Supabase's newer "secret key" first; the older service_role key only as a fallback */
function secretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const key = JSON.parse(raw).default;
      if (typeof key === "string" && key) return key;
    } catch {
      /* fall through to the legacy key */
    }
  }
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  throw new Error("The function has no Supabase secret key.");
}

let cached: Db | null = null;
function admin(): Db {
  if (!cached) {
    cached = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}

const store: Store = {
  async listAccounts(ids) {
    let query = admin().from("accounts").select("id, data, updated_at");
    if (ids) query = query.in("id", ids);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as AccountRow[];
  },

  async updateAccount(id, expectedUpdatedAt, data) {
    const { data: rows, error } = await admin()
      .from("accounts")
      .update({ data })
      .eq("id", id)
      .eq("updated_at", expectedUpdatedAt)
      .select("id");
    if (error) throw new Error(error.message);
    return (rows ?? []).length > 0;
  },

  async listJobs({ since }) {
    const jobs = new Map<string, Job>();
    const active = await admin()
      .from("refresh_jobs")
      .select("*")
      .in("status", ["running", "ingesting"]);
    if (active.error) throw new Error(active.error.message);
    for (const job of (active.data ?? []) as Job[]) jobs.set(job.id, job);

    if (since) {
      const recent = await admin().from("refresh_jobs").select("*").gte("started_at", since);
      if (recent.error) throw new Error(recent.error.message);
      for (const job of (recent.data ?? []) as Job[]) jobs.set(job.id, job);
    }
    return [...jobs.values()];
  },

  async insertJob(job: NewJob) {
    const { error } = await admin().from("refresh_jobs").insert(job);
    if (error) throw new Error(error.message);
  },

  async claimJob(id, runId) {
    const { data, error } = await admin()
      .from("refresh_jobs")
      .update({ status: "ingesting" })
      .eq("id", id)
      .eq("status", "running")
      .eq("apify_run_id", runId)
      .select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  },

  async patchJob(id, patch: JobPatch) {
    const { error } = await admin().from("refresh_jobs").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
  },
};

/* ---------- Apify ---------- */

async function apifyError(res: Response): Promise<Error> {
  let type = "";
  let detail = "";
  try {
    const body = await res.json();
    type = String(body?.error?.type ?? "");
    detail = String(body?.error?.message ?? "");
  } catch {
    /* not JSON */
  }
  const text = `Apify answered ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`;
  /* Other runs are using all the memory or run slots the plan allows. Running out of monthly
     credit is also a 402, but waiting doesn't help there, so it stays a normal error. */
  const busy =
    res.status === 402 &&
    (/memory-limit|concurrent/.test(type) || /memory limit|concurrent/i.test(detail));
  return busy ? new ApifyBusyError(text) : new Error(text);
}

function makeApify(token: string): Apify {
  const call = (path: string, init: RequestInit = {}) =>
    fetch(`${APIFY_BASE}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
    });

  return {
    async startRun(actor, input, memoryMb) {
      const res = await call(
        `/actors/${actor}/runs?maxTotalChargeUsd=${MAX_RUN_COST_USD}&memory=${memoryMb}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
      );
      if (!res.ok) throw await apifyError(res);
      const body = await res.json();
      return { id: String(body.data.id) };
    },

    async getRun(id) {
      const res = await call(`/actor-runs/${encodeURIComponent(id)}`);
      if (res.status === 404) return null;
      if (!res.ok) throw await apifyError(res);
      const body = await res.json();
      return {
        status: String(body.data.status),
        defaultDatasetId: String(body.data.defaultDatasetId),
      };
    },

    async getItems(datasetId) {
      const items: unknown[] = [];
      const page = 500;
      for (let offset = 0; ; offset += page) {
        const res = await call(
          `/datasets/${encodeURIComponent(datasetId)}/items?format=json&limit=${page}&offset=${offset}`,
        );
        if (!res.ok) throw await apifyError(res);
        const chunk = await res.json();
        if (!Array.isArray(chunk)) throw new Error("Apify sent something unexpected.");
        items.push(...chunk);
        if (chunk.length < page) break;
      }
      return items;
    },
  };
}

/* ---------- Thumbnails ---------- */

/* Hands covers to the thumbnails function, which shrinks and stores them */
async function saveCovers(items: CoverSource[]): Promise<Record<string, string>> {
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/thumbnails`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-cron-secret": Deno.env.get("CRON_SECRET") ?? "",
    },
    body: JSON.stringify({ items }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`the thumbnails function answered ${res.status}`);
  const body = await res.json();
  for (const [id, reason] of Object.entries(body.errors ?? {})) {
    console.error(`Thumbnails: ${id}: ${reason}`);
  }
  return body.covers ?? {};
}

const later = (work: Promise<void>) => {
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work);
};

/* ---------- Who is calling ---------- */

function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function authorize(
  req: Request,
): Promise<{ userId: string | null; scheduled: boolean } | null> {
  const secret = Deno.env.get("CRON_SECRET");
  const sent = req.headers.get("x-cron-secret");
  if (secret && sent && safeEqual(sent, secret)) return { userId: null, scheduled: true };

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return { userId: data.user.id, scheduled: false };
}

/* ---------- The request ---------- */

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "Use POST." });

  try {
    const who = await authorize(req);
    if (!who) return json(401, { error: "Not signed in." });

    const token = Deno.env.get("APIFY_TOKEN");
    if (!token) return json(500, { error: "The Apify token isn't set on the server." });

    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      /* an empty body is fine */
    }
    const input = isRecord(body) ? body : {};
    const deps = { store, apify: makeApify(token), saveCovers, later };

    if (input.action === "start") {
      const accountId = typeof input.accountId === "string" ? input.accountId : undefined;
      const result = await startRefresh(deps, {
        accountId,
        trigger: who.scheduled ? "schedule" : "manual",
        userId: who.userId,
      });
      return json(200, result);
    }
    if (input.action === "check") return json(200, await checkJobs(deps));
    return json(400, { error: "Unknown action." });
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: e instanceof Error ? e.message : "Something went wrong." });
  }
});
