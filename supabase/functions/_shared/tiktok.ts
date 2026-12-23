/* TikTok scraper results (clockworks/tiktok-scraper, profile runs) turned into dashboard posts.
   Plain TypeScript; the only import is the shared types and helpers from instagram.ts.
   The manual import in the dashboard (src/lib/tiktokImport.ts) has its own copy of this logic:
   when you change one, change the other. */

import { normHandle, normTag } from "./instagram.ts";
import type { HashtagPost, Post } from "./instagram.ts";

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

const count = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined;

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/* TikTok times are in UTC; the calendar day is taken as written, like the Instagram import */
function toDay(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const m = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/.exec(v.trim());
  if (!m) return undefined;
  const d = new Date(`${m[1]}T00:00:00`);
  return !Number.isNaN(d.getTime()) && toISO(d) === m[1] ? m[1] : undefined;
}

function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return toISO(d);
}

function httpUrl(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/* "https://www.tiktok.com/@balabala_ph" or "@balabala_ph" becomes "balabala_ph" */
function handleFromInput(v: unknown): string {
  const raw = str(v).trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) {
    try {
      return normHandle(new URL(raw).pathname.split("/").filter(Boolean)[0] ?? "");
    } catch {
      return "";
    }
  }
  return normHandle(raw);
}

/* ---------- Types ---------- */

export type TtIssueCode = "badDate" | "futureDate" | "duplicate" | "hashtag" | "unrecognized";

export interface TtHandleData {
  handle: string;
  followers?: number;
  own: Post[]; // the account's normal videos
  ads: Post[]; // videos TikTok flags as ads (isAd); left out of the numbers by default
  covers: Map<string, string[]>; // links to each video's cover; they expire after a few days
}

export interface TtParsed {
  handles: TtHandleData[];
  issues: Partial<Record<TtIssueCode, number>>;
}

export type TtParseResult =
  { kind: "ok"; data: TtParsed } | { kind: "error"; error: "notList" | "nothing" };

export function isTikTokItem(item: unknown): boolean {
  return isRec(item) && isRec(item.authorMeta) && "playCount" in item && "webVideoUrl" in item;
}

/* `today` is passed in so the same results always give the same answer */
export function parseTikTokFiles(files: unknown[], today: string): TtParseResult {
  const issues: TtParsed["issues"] = {};
  const bump = (code: TtIssueCode) => {
    issues[code] = (issues[code] ?? 0) + 1;
  };

  const byHandle = new Map<string, TtHandleData & { followersAt?: string }>();
  const get = (handle: string) => {
    let entry = byHandle.get(handle);
    if (!entry) {
      entry = { handle, own: [], ads: [], covers: new Map() };
      byHandle.set(handle, entry);
    }
    return entry;
  };

  const seen = new Set<string>();
  const latest = nextDay(today); // one day of slack for time zones
  let recognised = 0;

  for (const file of files) {
    if (!Array.isArray(file)) return { kind: "error", error: "notList" };

    for (const item of file) {
      if (!isTikTokItem(item)) {
        bump("unrecognized");
        continue;
      }
      const rec = item as Rec;
      const author = rec.authorMeta as Rec;

      /* Hashtag runs hold other creators' videos: they belong to Trending Topics */
      if (
        "searchHashtag" in rec ||
        (rec.fromProfileSection && rec.fromProfileSection !== "videos")
      ) {
        bump("hashtag");
        continue;
      }

      const owner = normHandle(str(author.name));
      const handle = handleFromInput(rec.input) || owner;
      if (!handle || (owner && owner !== handle)) {
        bump("unrecognized");
        continue;
      }
      const date = toDay(rec.createTimeISO);
      if (!date) {
        bump("badDate");
        continue;
      }
      if (date > latest) {
        bump("futureDate");
        continue;
      }
      const key = str(rec.id);
      if (!key) {
        bump("unrecognized");
        continue;
      }
      const id = `tt-${key}`;
      if (seen.has(id)) {
        bump("duplicate");
        continue;
      }
      seen.add(id);

      const post: Post = {
        id,
        caption: str(rec.text).trim(),
        date,
        views: count(rec.playCount),
        likes: count(rec.diggCount) ?? 0,
        comments: count(rec.commentCount) ?? 0,
        shares: count(rec.shareCount),
        saves: count(rec.collectCount),
        type: rec.isSlideshow === true ? "Slideshow" : "Video",
        url: httpUrl(rec.webVideoUrl) ?? "#",
      };

      const entry = get(handle);
      /* Every item repeats the author's follower count; keep the one from the newest video */
      const fans = count(author.fans);
      if (fans !== undefined && (!entry.followersAt || date >= entry.followersAt)) {
        entry.followers = fans;
        entry.followersAt = date;
      }
      const video = isRec(rec.videoMeta) ? rec.videoMeta : {};
      const covers = [httpUrl(video.coverUrl), httpUrl(video.originalCoverUrl)].filter(
        (link): link is string => link !== undefined,
      );
      if (covers.length > 0) entry.covers.set(id, covers);
      (rec.isAd === true ? entry.ads : entry.own).push(post);
      recognised += 1;
    }
  }

  if (recognised === 0) return { kind: "error", error: "nothing" };

  const newestFirst = (a: Post, b: Post) => b.date.localeCompare(a.date);
  const handles = [...byHandle.values()]
    .map(({ handle, followers, own, ads, covers }) => ({
      handle,
      followers,
      own: own.sort(newestFirst),
      ads: ads.sort(newestFirst),
      covers,
    }))
    .sort((a, b) => a.handle.localeCompare(b.handle));
  return { kind: "ok", data: { handles, issues } };
}

/* ---------- Hashtag runs (for Trending Topics) ---------- */

/* Hashtag results grouped by tag. Ads are left out, like on profiles, so paid reach doesn't
   pass for a trend. */
export function parseTikTokHashtags(items: unknown[], today: string): Map<string, HashtagPost[]> {
  const latest = nextDay(today);
  const byTag = new Map<string, HashtagPost[]>();
  const seen = new Set<string>();

  for (const item of items) {
    if (!isTikTokItem(item)) continue;
    const rec = item as Rec;
    const search = isRec(rec.searchHashtag) ? rec.searchHashtag : null;
    const tag = normTag(str(search?.name) || str(rec.input));
    if (!search || !tag || rec.isAd === true) continue;

    const creator = normHandle(str((rec.authorMeta as Rec).name));
    const date = toDay(rec.createTimeISO);
    const views = count(rec.playCount);
    const url = httpUrl(rec.webVideoUrl);
    if (!creator || !date || date > latest || views === undefined || !url) continue;
    if (seen.has(`${tag}|${url}`)) continue;
    seen.add(`${tag}|${url}`);

    const list = byTag.get(tag) ?? [];
    list.push({ platform: "tt", creator, views, date, url });
    byTag.set(tag, list);
  }
  return byTag;
}
