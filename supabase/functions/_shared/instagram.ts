/* Instagram scraper results turned into dashboard posts.
   Plain TypeScript with no imports, so it runs anywhere.
   The manual import in the dashboard (src/lib/instagramImport.ts) has its own copy of this logic:
   when you change one, change the other. */

export interface Post {
  id: string;
  caption: string;
  date: string; // YYYY-MM-DD
  views?: number;
  likes: number;
  comments: number;
  shares?: number;
  saves?: number;
  type?: string;
  cover?: string;
  url: string;
}

/* The newest posts kept per account. Older ones are dropped when this is exceeded. */
const MAX_POSTS = 300;

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/* A count. Negative numbers (Instagram's "hidden") and missing values come back undefined. */
const count = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined;

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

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

/* A link to one post, such as "https://www.instagram.com/p/ABC123/", instead of a profile */
export const isPostUrl = (url: unknown): url is string =>
  typeof url === "string" && /^https:\/\/(www\.)?instagram\.com\/(p|reel|tv)\/[\w-]+\/?$/.test(url);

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
  covers: Map<string, string[]>; // links to each post's cover; they expire after a few days
  sawNoItems: boolean; // the scraper reported no posts for this profile
}

export interface IgParsed {
  handles: IgHandleData[];
  issues: Partial<Record<IgIssueCode, number>>;
}

export type IgParseResult =
  { kind: "ok"; data: IgParsed } | { kind: "error"; error: "notList" | "nothing" };

/* ---------- Reading the results ---------- */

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

/* `today` is passed in so the same results always give the same answer */
export function parseInstagramFiles(files: unknown[], today: string): IgParseResult {
  const issues: IgParsed["issues"] = {};
  const bump = (code: IgIssueCode) => {
    issues[code] = (issues[code] ?? 0) + 1;
  };

  const byHandle = new Map<string, IgHandleData>();
  const get = (handle: string) => {
    let entry = byHandle.get(handle);
    if (!entry) {
      entry = {
        handle,
        own: [],
        collabs: [],
        hiddenIds: new Set(),
        covers: new Map(),
        sawNoItems: false,
      };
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
      const kind = classify(item);
      if (kind === "other") {
        bump("unrecognized");
        continue;
      }
      const rec = item as Rec;

      if (kind === "error") {
        const handle = isPostUrl(rec.inputUrl) ? "" : handleFromUrl(rec.inputUrl);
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
      /* A post looked up by its own link has no profile in the link: it belongs to its owner */
      const handle = isPostUrl(rec.inputUrl) ? owner : handleFromUrl(rec.inputUrl) || owner;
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
      const cover = httpUrl(rec.displayUrl);
      if (cover) entry.covers.set(id, [cover]);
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

function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return toISO(d);
}

/* New and changed posts are merged into what the account already holds, matched by post id.
   Posts that aren't in the results stay, so a short refresh never erases older history.
   Thumbnails already saved are kept too: the results never carry one. */
export function mergePosts(existing: Post[], fresh: Post[]): Post[] {
  const byId = new Map(existing.map((p) => [p.id, p] as const));
  for (const p of fresh) byId.set(p.id, { ...p, cover: p.cover ?? byId.get(p.id)?.cover });
  return [...byId.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_POSTS);
}

/* ---------- Hashtag runs (for Trending Topics) ---------- */

export interface HashtagPost {
  platform: "tt" | "ig" | "yt";
  creator: string;
  views: number;
  date: string; // YYYY-MM-DD
  url: string;
}

export const normTag = (s: string) => s.trim().replace(/^#+/, "").replace(/\s+/g, "").toLowerCase();

/* The Instagram page of a hashtag, which is what the scraper is given... */
export const hashtagUrl = (tag: string) =>
  `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/`;

/* ...and the hashtag back from that link, or "" when it is some other link */
function tagFromUrl(url: unknown): string {
  if (typeof url !== "string") return "";
  try {
    const m = /^\/explore\/tags\/([^/]+)/.exec(new URL(url).pathname);
    return m ? normTag(decodeURIComponent(m[1])) : "";
  } catch {
    return "";
  }
}

/* Hashtag results grouped by tag. Trending Topics ranks by views and Instagram only gives a view
   count for videos, so photos and carousels are left out. Paid partnerships are left out too,
   like TikTok ads. */
export function parseInstagramHashtags(
  items: unknown[],
  today: string,
): Map<string, HashtagPost[]> {
  const latest = nextDay(today);
  const byTag = new Map<string, HashtagPost[]>();
  const seen = new Set<string>();

  for (const item of items) {
    if (classify(item) !== "post") continue;
    const rec = item as Rec;
    const tag = tagFromUrl(rec.inputUrl);
    if (!tag || rec.paidPartnership === true) continue;

    const creator = normHandle(str(rec.ownerUsername));
    const date = toDay(rec.timestamp);
    const views = count(rec.videoPlayCount) ?? count(rec.igPlayCount);
    const url = httpUrl(rec.url);
    if (!creator || !date || date > latest || views === undefined || !url) continue;
    if (seen.has(`${tag}|${url}`)) continue;
    seen.add(`${tag}|${url}`);

    const list = byTag.get(tag) ?? [];
    list.push({ platform: "ig", creator, views, date, url });
    byTag.set(tag, list);
  }
  return byTag;
}
