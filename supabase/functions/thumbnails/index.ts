/* The "thumbnails" Edge Function: copies post covers into Supabase Storage as small images.

   The cover links from the scrapers stop working after a few days, so the "refresh" function sends
   them here right after saving new posts. It is a separate function because each one has its own
   allowance of processing time, and shrinking images uses a lot of it.

   POST { "items": [{ "id": "ig-ABC", "urls": ["https://..."] }] }
   answers { "covers": { "ig-ABC": "https://..." }, "errors": { "tt-123": "why it failed" } }

   Only the refresh function may call it, with the CRON_SECRET in an x-cron-secret header. */

import { createClient } from "npm:@supabase/supabase-js@2";
import { PhotonImage, SamplingFilter, resize } from "npm:@cf-wasm/photon@0.4.2/node";

const BUCKET = "thumbnails";
const WIDTH = 240; // twice the largest size shown, so it stays sharp on phones
const QUALITY = 75;
const MAX_ITEMS = 10;
const MAX_SOURCE_BYTES = 5_000_000;
const FETCH_TIMEOUT_MS = 10_000;

/* Only the image servers of Instagram and TikTok */
const ALLOWED_HOST = /(^|\.)(cdninstagram\.com|fbcdn\.net|tiktokcdn(-[a-z]+)?\.com)$/;
const POST_ID = /^(ig|tt)-[A-Za-z0-9_-]{1,64}$/;

interface Item {
  id: string;
  urls: string[];
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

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

function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/* ---------- One image ---------- */

function allowed(link: string): boolean {
  try {
    const url = new URL(link);
    return url.protocol === "https:" && ALLOWED_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

async function download(link: string): Promise<Uint8Array> {
  const res = await fetch(link, {
    redirect: "error",
    /* Without this, TikTok may choose a format that can't be read here */
    headers: { Accept: "image/jpeg,image/webp,image/png" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`the image server answered ${res.status}`);
  }
  if (Number(res.headers.get("content-length") ?? 0) > MAX_SOURCE_BYTES) {
    await res.body?.cancel();
    throw new Error("the image is too large");
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_SOURCE_BYTES) throw new Error("the image is too large");
  return bytes;
}

/* JPEG, PNG or WebP: the formats the image library can read */
function readable(b: Uint8Array): boolean {
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  return (
    (b[0] === 0xff && b[1] === 0xd8) ||
    text(1, 4) === "PNG" ||
    (text(0, 4) === "RIFF" && text(8, 12) === "WEBP")
  );
}

function shrink(bytes: Uint8Array): Uint8Array {
  if (!readable(bytes)) throw new Error("the image format isn't supported");
  const image = PhotonImage.new_from_byteslice(bytes);
  try {
    const width = Math.min(WIDTH, image.get_width());
    const height = Math.max(1, Math.round((image.get_height() * width) / image.get_width()));
    const small = resize(image, width, height, SamplingFilter.Triangle);
    try {
      return small.get_bytes_jpeg(QUALITY);
    } finally {
      small.free();
    }
  } finally {
    image.free();
  }
}

/* The first link that works, as a small JPEG */
async function makeThumbnail(urls: string[]): Promise<Uint8Array> {
  let problem: unknown = new Error("there is no usable link");
  for (const url of urls.filter(allowed)) {
    try {
      return shrink(await download(url));
    } catch (e) {
      problem = e;
    }
  }
  throw problem;
}

/* ---------- Storage ---------- */

const db = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

/* The covers are public posts, so the bucket is public too: anyone with an image's link can open
   it, but nobody can list the bucket or write to it without the secret key. */
async function ensureBucket(): Promise<void> {
  const { error } = await db.storage.getBucket(BUCKET);
  if (!error) return;
  const created = await db.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: 200_000,
    allowedMimeTypes: ["image/jpeg"],
  });
  /* Another call may have created it a moment ago */
  if (created.error && !/already exists/i.test(created.error.message)) {
    throw new Error(created.error.message);
  }
}

const publicUrl = (path: string) => db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

/* The lasting link of a post's thumbnail. One that is already stored isn't made again. */
async function thumbnailFor({ id, urls }: Item): Promise<string> {
  const path = `${id}.jpg`;
  const { data: stored } = await db.storage.from(BUCKET).exists(path);
  if (stored) return publicUrl(path);
  const bytes = await makeThumbnail(urls);
  const { error } = await db.storage.from(BUCKET).upload(path, bytes, {
    contentType: "image/jpeg",
    cacheControl: "31536000", // a year: browsers download each image once
    upsert: true,
  });
  if (error) throw new Error(error.message);
  return publicUrl(path);
}

/* ---------- The request ---------- */

function readItems(body: unknown): Item[] {
  if (!isRecord(body) || !Array.isArray(body.items)) return [];
  const items: Item[] = [];
  for (const v of body.items) {
    if (!isRecord(v) || typeof v.id !== "string" || !POST_ID.test(v.id)) continue;
    if (!Array.isArray(v.urls)) continue;
    items.push({ id: v.id, urls: v.urls.filter((u): u is string => typeof u === "string") });
  }
  return items.slice(0, MAX_ITEMS);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST." });
  const secret = Deno.env.get("CRON_SECRET");
  const sent = req.headers.get("x-cron-secret");
  if (!secret || !sent || !safeEqual(sent, secret)) return json(401, { error: "Not allowed." });

  try {
    const items = readItems(await req.json().catch(() => null));
    const covers: Record<string, string> = {};
    const errors: Record<string, string> = {};
    if (items.length > 0) await ensureBucket();
    await Promise.all(
      items.map(async (item) => {
        try {
          covers[item.id] = await thumbnailFor(item);
        } catch (e) {
          errors[item.id] = message(e);
        }
      }),
    );
    return json(200, { covers, errors });
  } catch (e) {
    console.error(e);
    return json(500, { error: message(e) });
  }
});
