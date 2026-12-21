import { addDays, toISO, todayISO } from "@/lib/dates";
import { mergePosts, normHandle } from "@/lib/instagramImport";
import { useAccountStore } from "@/store/useAccountStore";
import type { Account, Post } from "@/types";

/* Reads the results of Apify's TikTok scraper (clockworks/tiktok-scraper), profile runs only.
   Each video item carries its author (authorMeta, with the follower count in `fans`),
   the profile that was scraped (`input`) and every count TikTok shows publicly. */

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

const count = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined;

/* TikTok times are in UTC. The calendar day is taken as written, the same way the Instagram
   import does, so both platforms count days alike. */
function toDay(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const m = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/.exec(v.trim());
  if (!m) return undefined;
  const d = new Date(`${m[1]}T00:00:00`);
  return !Number.isNaN(d.getTime()) && toISO(d) === m[1] ? m[1] : undefined;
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
      const first = new URL(raw).pathname.split("/").filter(Boolean)[0] ?? "";
      return normHandle(first);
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
  ads: Post[]; // videos TikTok flags as ads (isAd)
}

export interface TtParsed {
  handles: TtHandleData[];
  issues: Partial<Record<TtIssueCode, number>>;
}

export type TtParseResult =
  { kind: "ok"; data: TtParsed } | { kind: "error"; error: "notList" | "nothing" };

export interface TtPlan {
  handle: string;
  account?: Account;
  followers?: number;
  fresh: Post[]; // the imported videos, after the ads choice
  videos: number;
  slideshows: number;
  added: number;
  updated: number;
  adCount: number;
  adViews: number;
  oldest?: string;
  newest?: string;
  willChange: boolean;
}

/* ---------- Recognising files ---------- */

/* True when the item looks like a TikTok scraper result rather than an Instagram one */
export function isTikTokItem(item: unknown): boolean {
  return isRec(item) && isRec(item.authorMeta) && "playCount" in item && "webVideoUrl" in item;
}

/* ---------- Reading the files ---------- */

export function parseTikTokFiles(files: unknown[]): TtParseResult {
  const issues: TtParsed["issues"] = {};
  const bump = (code: TtIssueCode) => {
    issues[code] = (issues[code] ?? 0) + 1;
  };

  const byHandle = new Map<string, TtHandleData & { followersAt?: string }>();
  const get = (handle: string) => {
    let entry = byHandle.get(handle);
    if (!entry) {
      entry = { handle, own: [], ads: [] };
      byHandle.set(handle, entry);
    }
    return entry;
  };

  const seen = new Set<string>();
  const latest = addDays(todayISO(), 1); // one day of slack for time zones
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

      /* Hashtag runs hold other creators' videos: they belong to Trending Topics, not here */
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
      (rec.isAd === true ? entry.ads : entry.own).push(post);
      recognised += 1;
    }
  }

  if (recognised === 0) return { kind: "error", error: "nothing" };

  const newestFirst = (a: Post, b: Post) => b.date.localeCompare(a.date);
  const handles = [...byHandle.values()]
    .map(({ handle, followers, own, ads }) => ({
      handle,
      followers,
      own: own.sort(newestFirst),
      ads: ads.sort(newestFirst),
    }))
    .sort((a, b) => a.handle.localeCompare(b.handle));
  return { kind: "ok", data: { handles, issues } };
}

/* ---------- Planning and applying ---------- */

export function planTikTok(parsed: TtParsed, accounts: Account[], includeAds: boolean): TtPlan[] {
  return parsed.handles.map((d) => {
    const account = accounts.find((a) => normHandle(a.handles.tt ?? "") === d.handle);
    const fresh = (includeAds ? [...d.own, ...d.ads] : d.own).sort((a, b) =>
      b.date.localeCompare(a.date),
    );
    const known = new Set((account?.posts.tt ?? []).map((p) => p.id));
    const added = fresh.filter((p) => !known.has(p.id)).length;

    return {
      handle: d.handle,
      account,
      followers: d.followers,
      fresh,
      videos: fresh.filter((p) => p.type === "Video").length,
      slideshows: fresh.filter((p) => p.type === "Slideshow").length,
      added,
      updated: fresh.length - added,
      adCount: d.ads.length,
      adViews: d.ads.reduce((sum, p) => sum + (p.views ?? 0), 0),
      oldest: fresh[fresh.length - 1]?.date,
      newest: fresh[0]?.date,
      willChange: Boolean(account) && (fresh.length > 0 || d.followers !== undefined),
    };
  });
}

/* Only TikTok followers and posts change; the merge uses the account as it is right now.
   Ads that were imported earlier stay until they age out, so switch "include ads" on
   consistently if you use it. */
export function applyTikTok(plans: TtPlan[]): number {
  let applied = 0;
  const today = todayISO();

  for (const plan of plans) {
    if (!plan.account || !plan.willChange) continue;
    const current = useAccountStore.getState().accounts.find((a) => a.id === plan.account?.id);
    if (!current) continue;

    const newest = plan.newest && plan.newest > today ? plan.newest : today;
    useAccountStore.getState().updateAccount(current.id, {
      followers:
        plan.followers !== undefined
          ? { ...current.followers, tt: plan.followers }
          : current.followers,
      posts:
        plan.fresh.length > 0
          ? { ...current.posts, tt: mergePosts(current.posts.tt, plan.fresh) }
          : current.posts,
      dataAsOf: newest,
    });
    applied += 1;
  }
  return applied;
}
