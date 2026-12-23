import { addDays, toISO, todayISO } from "@/lib/dates";
import { useAccountStore } from "@/store/useAccountStore";
import type { Account, Post } from "@/types";

/* The newest posts kept per account. Older ones are dropped when this is exceeded. */
const MAX_POSTS = 300;

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/* A count. Negative numbers (Instagram's "hidden") and missing values come back undefined. */
const count = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined;

function toDay(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const m = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/.exec(v.trim());
  if (!m) return undefined;
  const d = new Date(`${m[1]}T00:00:00`);
  return !Number.isNaN(d.getTime()) && toISO(d) === m[1] ? m[1] : undefined;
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

export const normHandle = (s: string) => s.trim().replace(/^@+/, "").toLowerCase();

/* "https://www.instagram.com/balabala.ph/" becomes "balabala.ph" */
function handleFromUrl(url: unknown): string {
  if (typeof url !== "string") return "";
  try {
    return normHandle(new URL(url).pathname.split("/").filter(Boolean)[0] ?? "");
  } catch {
    return "";
  }
}

/* The scraper's names for post types, in the dashboard's words */
const TYPE_LABEL: Record<string, string> = { Video: "Reel", Sidecar: "Carousel", Image: "Photo" };

/* ---------- Types ---------- */

export type IgIssueCode = "badDate" | "futureDate" | "noViews" | "duplicate" | "unrecognized";

export interface IgHandleData {
  handle: string; // lower-case, the profile that was scraped
  followers?: number;
  own: Post[]; // posted by the account itself
  collabs: Post[]; // posted by someone else, with the account as co-author
  hiddenIds: Set<string>; // posts whose like count is hidden
  sawNoItems: boolean; // the scraper reported no posts for this profile
}

export interface IgParsed {
  handles: IgHandleData[];
  issues: Partial<Record<IgIssueCode, number>>;
}

export type IgParseResult =
  { kind: "ok"; data: IgParsed } | { kind: "error"; error: "notList" | "nothing" };

export interface IgPlan {
  handle: string;
  account?: Account;
  followers?: number;
  fresh: Post[]; // the imported posts, after the collab choice
  reels: number;
  photos: number;
  carousels: number;
  added: number;
  updated: number;
  collabCount: number;
  collabViews: number;
  hiddenLikes: number;
  oldest?: string;
  newest?: string;
  noPosts: boolean;
  willChange: boolean;
}

/* ---------- Reading the files ---------- */

type Kind = "profile" | "post" | "error" | "other";

function classify(item: unknown): Kind {
  if (!isRec(item)) return "other";
  if (typeof item.error === "string") return "error";
  if (
    typeof item.username === "string" &&
    typeof item.followersCount === "number" &&
    Array.isArray(item.latestPosts)
  ) {
    return "profile";
  }
  if (typeof item.ownerUsername === "string" && typeof item.timestamp === "string") return "post";
  return "other";
}

export function parseInstagramFiles(files: unknown[]): IgParseResult {
  const issues: IgParsed["issues"] = {};
  const bump = (code: IgIssueCode) => {
    issues[code] = (issues[code] ?? 0) + 1;
  };

  const byHandle = new Map<string, IgHandleData>();
  const get = (handle: string) => {
    let entry = byHandle.get(handle);
    if (!entry) {
      entry = { handle, own: [], collabs: [], hiddenIds: new Set(), sawNoItems: false };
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
      const kind = classify(item);
      if (kind === "other") {
        bump("unrecognized");
        continue;
      }
      const rec = item as Rec;

      if (kind === "error") {
        const handle = handleFromUrl(rec.inputUrl);
        if (!handle) {
          bump("unrecognized");
          continue;
        }
        get(handle).sawNoItems = true;
        recognised += 1;
        continue;
      }

      if (kind === "profile") {
        const handle = normHandle(str(rec.username)) || handleFromUrl(rec.inputUrl);
        if (!handle) {
          bump("unrecognized");
          continue;
        }
        get(handle).followers = count(rec.followersCount);
        recognised += 1;
        continue;
      }

      /* A post: a reel, a photo or a carousel */
      const owner = normHandle(str(rec.ownerUsername));
      const handle = handleFromUrl(rec.inputUrl) || owner;
      if (!handle) {
        bump("unrecognized");
        continue;
      }
      const date = toDay(rec.timestamp);
      if (!date) {
        bump("badDate");
        continue;
      }
      if (date > latest) {
        bump("futureDate");
        continue;
      }
      const key = str(rec.shortCode) || str(rec.id) || str(rec.url);
      if (!key) {
        bump("unrecognized");
        continue;
      }
      const id = `ig-${key}`;
      if (seen.has(`${handle}|${id}`)) {
        bump("duplicate");
        continue;
      }
      seen.add(`${handle}|${id}`);

      /* Only videos carry a view count. A video without one is kept, without views. */
      const isVideo = str(rec.type) === "Video" || "videoPlayCount" in rec;
      const views = count(rec.videoPlayCount);
      if (isVideo && views === undefined) bump("noViews");

      const likes = count(rec.likesCount);
      const post: Post = {
        id,
        caption: str(rec.caption).trim(),
        date,
        views,
        likes: likes ?? 0,
        comments: count(rec.commentsCount) ?? 0,
        type: TYPE_LABEL[str(rec.type)] ?? (str(rec.productType) === "clips" ? "Reel" : undefined),
        url: httpUrl(rec.url) ?? "#",
      };

      const entry = get(handle);
      if (likes === undefined) entry.hiddenIds.add(id);
      (owner === handle ? entry.own : entry.collabs).push(post);
      recognised += 1;
    }
  }

  if (recognised === 0) return { kind: "error", error: "nothing" };

  const newestFirst = (a: Post, b: Post) => b.date.localeCompare(a.date);
  const handles = [...byHandle.values()].sort((a, b) => a.handle.localeCompare(b.handle));
  for (const h of handles) {
    h.own.sort(newestFirst);
    h.collabs.sort(newestFirst);
  }
  return { kind: "ok", data: { handles, issues } };
}

/* ---------- Planning and applying ---------- */

/* New and changed posts are merged into what the account already holds, matched by post id.
   Posts that aren't in the file stay, so a short refresh never erases older history.
   Thumbnails saved by the automatic refresh are kept too: the file never carries one. */
export function mergePosts(existing: Post[], fresh: Post[]): Post[] {
  const byId = new Map(existing.map((p) => [p.id, p] as const));
  for (const p of fresh) byId.set(p.id, { ...p, cover: p.cover ?? byId.get(p.id)?.cover });
  return [...byId.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_POSTS);
}

export function planInstagram(
  parsed: IgParsed,
  accounts: Account[],
  includeCollabs: boolean,
): IgPlan[] {
  return parsed.handles.map((d) => {
    const account = accounts.find((a) => normHandle(a.handles.ig ?? "") === d.handle);
    const fresh = (includeCollabs ? [...d.own, ...d.collabs] : d.own).sort((a, b) =>
      b.date.localeCompare(a.date),
    );
    const known = new Set((account?.posts.ig ?? []).map((p) => p.id));
    const added = fresh.filter((p) => !known.has(p.id)).length;
    const ofType = (type: string) => fresh.filter((p) => p.type === type).length;

    return {
      handle: d.handle,
      account,
      followers: d.followers,
      fresh,
      reels: ofType("Reel"),
      photos: ofType("Photo"),
      carousels: ofType("Carousel"),
      added,
      updated: fresh.length - added,
      collabCount: d.collabs.length,
      collabViews: d.collabs.reduce((sum, p) => sum + (p.views ?? 0), 0),
      hiddenLikes: fresh.filter((p) => d.hiddenIds.has(p.id)).length,
      oldest: fresh[fresh.length - 1]?.date,
      newest: fresh[0]?.date,
      noPosts: d.sawNoItems && d.own.length === 0 && d.collabs.length === 0,
      willChange: Boolean(account) && (fresh.length > 0 || d.followers !== undefined),
    };
  });
}

/* Followers and posts change only when the file has them; nothing else is touched.
   The merge uses the account as it is right now, in case a teammate changed it meanwhile. */
export function applyInstagram(plans: IgPlan[]): number {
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
          ? { ...current.followers, ig: plan.followers }
          : current.followers,
      posts:
        plan.fresh.length > 0
          ? { ...current.posts, ig: mergePosts(current.posts.ig, plan.fresh) }
          : current.posts,
      dataAsOf: newest,
    });
    applied += 1;
  }
  return applied;
}
