import { useAccountStore } from "@/store/useAccountStore";
import { addDays, toISO, todayISO } from "@/lib/dates";
import { PLATFORM_META } from "@/lib/platforms";
import { PLATFORMS, activePlatforms } from "@/lib/stats";
import type { Account, HashtagPost, Platform, Post, TrackedHashtag } from "@/types";

const APP_ID = "fresh-media-stats";
const BACKUP_APP_ID = "fresh-media-dashboard";
const VERSION = 1;

/* Limits keep the browser's saved data small */
const MAX_POSTS = 500;
const MAX_TAGS = 50;
const MAX_TAG_POSTS = 200;

/* ---------- Types ---------- */

export type IssueCode =
  "badPost" | "badDate" | "futureDate" | "noViews" | "duplicate" | "badHashtagPost" | "truncated";

export interface Issue {
  code: IssueCode;
  count: number;
  examples: string[];
}

export interface ImportedHashtag {
  tag: string;
  posts: HashtagPost[];
}

export interface ParsedStats {
  dataAsOf?: string;
  followers: Partial<Record<Platform, number>>;
  posts: Partial<Record<Platform, Post[]>>; // only platforms with at least one valid post
  hashtags: ImportedHashtag[];
  issues: Issue[];
}

export type ParseResult =
  | { kind: "ok"; data: ParsedStats }
  | {
      kind: "error";
      error: "notJson" | "notStats" | "isBackup" | "newer" | "empty";
      issues?: Issue[];
    };

export interface PlatformPlan {
  platform: Platform;
  followers?: number;
  posts: number;
  replaces: number;
  oldest?: string;
  newest?: string;
  hasHandle: boolean;
}

export interface ImportPlan {
  patch: Pick<Account, "followers" | "posts" | "hashtags" | "dataAsOf">;
  platforms: PlatformPlan[];
  hashtags: { updated: number; added: number; kept: number; skippedPosts: number };
  dataAsOf: string;
  raised: boolean;
}

/* ---------- Small checks ---------- */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/* A count: a number, or text like "1,234". Never negative. */
function toNum(v: unknown): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/[\s,]/g, ""));
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
  }
  return undefined;
}

/* "2026-12-07" or "2026-12-07T10:30:00Z" becomes "2026-12-07"; real calendar dates only */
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

const isHashtagPlatform = (v: unknown): v is "tt" | "ig" => v === "tt" || v === "ig";
const normalizeHashtag = (s: string) =>
  s.trim().replace(/^#+/, "").replace(/\s+/g, "").toLowerCase();

function createLog() {
  const map = new Map<IssueCode, Issue>();
  return {
    add(code: IssueCode, example?: string) {
      const issue = map.get(code) ?? { code, count: 0, examples: [] };
      issue.count += 1;
      if (example && issue.examples.length < 3) issue.examples.push(example);
      map.set(code, issue);
    },
    list: () => [...map.values()],
  };
}
type Log = ReturnType<typeof createLog>;

/* ---------- Cleaning ---------- */

type PostFields = Omit<Post, "id">;

function cleanPost(v: unknown, index: number, latest: string, log: Log): PostFields | null {
  if (!isRecord(v)) {
    log.add("badPost", `#${index + 1}`);
    return null;
  }
  const caption = (str(v.caption) || str(v.title)).trim(); // YouTube exports often say "title"
  const name = (caption || `#${index + 1}`).slice(0, 40);

  const date = toDay(v.date);
  if (!date) {
    log.add("badDate", name);
    return null;
  }
  if (date > latest) {
    log.add("futureDate", name);
    return null;
  }
  const views = toNum(v.views);
  if (views === undefined) {
    log.add("noViews", name);
    return null;
  }

  const type = str(v.type).trim();
  return {
    caption,
    date,
    views,
    likes: toNum(v.likes) ?? 0,
    comments: toNum(v.comments) ?? 0,
    shares: toNum(v.shares),
    saves: toNum(v.saves),
    type: type || undefined,
    cover: httpUrl(v.cover),
    url: httpUrl(v.url) ?? "#",
  };
}

function cleanPosts(raw: unknown, platform: Platform, latest: string, log: Log): Post[] {
  const seen = new Set<string>();
  const kept: PostFields[] = [];

  arr(raw).forEach((item, i) => {
    const post = cleanPost(item, i, latest, log);
    if (!post) return;
    const key = post.url !== "#" ? post.url : `${post.date}|${post.caption}|${post.views}`;
    if (seen.has(key)) {
      log.add("duplicate", post.caption.slice(0, 40));
      return;
    }
    seen.add(key);
    kept.push(post);
  });

  kept.sort((a, b) => b.date.localeCompare(a.date));
  if (kept.length > MAX_POSTS) {
    log.add("truncated", PLATFORM_META[platform].name);
    kept.length = MAX_POSTS;
  }
  return kept.map((p, i) => ({ ...p, id: `${platform}-${i}` }));
}

function cleanHashtagPost(v: unknown, tag: string, latest: string, log: Log): HashtagPost | null {
  if (!isRecord(v)) {
    log.add("badHashtagPost", `#${tag}`);
    return null;
  }
  const platform = v.platform;
  const date = toDay(v.date);
  const views = toNum(v.views);
  const creator = str(v.creator).trim();

  if (!isHashtagPlatform(platform) || !date || date > latest || views === undefined || !creator) {
    log.add("badHashtagPost", `#${tag}`);
    return null;
  }
  return {
    platform,
    creator: creator.startsWith("@") ? creator : `@${creator}`,
    views,
    date,
    url: httpUrl(v.url) ?? "#",
  };
}

function cleanHashtags(raw: unknown, latest: string, log: Log): ImportedHashtag[] {
  const byTag = new Map<string, HashtagPost[]>();

  for (const item of arr(raw)) {
    if (!isRecord(item)) continue;
    const tag = normalizeHashtag(str(item.tag));
    if (!tag) continue;
    const list = byTag.get(tag) ?? [];
    for (const p of arr(item.posts)) {
      const post = cleanHashtagPost(p, tag, latest, log);
      if (post) list.push(post);
    }
    byTag.set(tag, list);
  }

  const out: ImportedHashtag[] = [];
  for (const [tag, list] of byTag) {
    const seen = new Set<string>();
    const unique = list.filter((p) => {
      const key = p.url !== "#" ? p.url : `${p.platform}|${p.creator}|${p.date}|${p.views}`;
      if (seen.has(key)) {
        log.add("duplicate", `#${tag}`);
        return false;
      }
      seen.add(key);
      return true;
    });
    if (unique.length === 0) continue;
    unique.sort((a, b) => b.date.localeCompare(a.date));
    if (unique.length > MAX_TAG_POSTS) {
      log.add("truncated", `#${tag}`);
      unique.length = MAX_TAG_POSTS;
    }
    out.push({ tag, posts: unique });
  }
  if (out.length > MAX_TAGS) {
    log.add("truncated", "hashtags");
    out.length = MAX_TAGS;
  }
  return out;
}

/* ---------- Parse ---------- */

export function parseStatsFile(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { kind: "error", error: "notJson" };
  }
  if (!isRecord(raw)) return { kind: "error", error: "notStats" };
  if (raw.app === BACKUP_APP_ID) return { kind: "error", error: "isBackup" };
  if (raw.app !== APP_ID) return { kind: "error", error: "notStats" };
  if (typeof raw.version === "number" && raw.version > VERSION) {
    return { kind: "error", error: "newer" };
  }

  const log = createLog();
  const latest = addDays(todayISO(), 1); // one day of slack for time zones

  const followersIn: Record<string, unknown> = isRecord(raw.followers) ? raw.followers : {};
  const postsIn: Record<string, unknown> = isRecord(raw.posts) ? raw.posts : {};
  const followers: ParsedStats["followers"] = {};
  const posts: ParsedStats["posts"] = {};

  for (const p of PLATFORMS) {
    const count = toNum(followersIn[p]);
    if (count !== undefined) followers[p] = count;
    const list = cleanPosts(postsIn[p], p, latest, log);
    if (list.length > 0) posts[p] = list;
  }
  const hashtags = cleanHashtags(raw.hashtags, latest, log);

  if (
    Object.keys(followers).length === 0 &&
    Object.keys(posts).length === 0 &&
    hashtags.length === 0
  ) {
    return { kind: "error", error: "empty", issues: log.list() };
  }

  return {
    kind: "ok",
    data: { dataAsOf: toDay(raw.dataAsOf), followers, posts, hashtags, issues: log.list() },
  };
}

/* ---------- Plan and apply ---------- */

export function planImport(data: ParsedStats, account: Account): ImportPlan {
  const followers = { ...account.followers, ...data.followers };
  const posts: Account["posts"] = {
    tt: data.posts.tt ?? account.posts.tt,
    ig: data.posts.ig ?? account.posts.ig,
    yt: data.posts.yt ?? account.posts.yt,
  };

  /* Tracked hashtags get new results; unknown ones are added */
  const incoming = new Map(data.hashtags.map((h) => [h.tag, h]));
  let updated = 0;
  let skippedPosts = 0;

  const nextHashtags: TrackedHashtag[] = account.hashtags.map((h) => {
    const next = incoming.get(h.tag);
    if (!next) return h;
    incoming.delete(h.tag);
    const usable = next.posts.filter((p) => h.platforms.includes(p.platform));
    skippedPosts += next.posts.length - usable.length;
    if (usable.length === 0) return h;
    updated += 1;
    return { ...h, posts: usable };
  });

  let added = 0;
  for (const h of incoming.values()) {
    const platforms: Platform[] = (["tt", "ig"] as const).filter((p) =>
      h.posts.some((x) => x.platform === p),
    );
    nextHashtags.push({ tag: h.tag, platforms, paused: false, posts: h.posts });
    added += 1;
  }

  /* "Data as of" can't be earlier than the newest post it contains */
  const declared = data.dataAsOf ?? todayISO();
  let newest = "";
  for (const p of PLATFORMS)
    for (const post of posts[p]) if (post.date > newest) newest = post.date;
  for (const h of nextHashtags)
    for (const post of h.posts) if (post.date > newest) newest = post.date;
  const dataAsOf = newest > declared ? newest : declared;

  const platforms: PlatformPlan[] = PLATFORMS.flatMap((p) => {
    const list = data.posts[p];
    const count = data.followers[p];
    if (!list && count === undefined) return [];
    return [
      {
        platform: p,
        followers: count,
        posts: list?.length ?? 0,
        replaces: list ? account.posts[p].length : 0,
        oldest: list?.[list.length - 1]?.date,
        newest: list?.[0]?.date,
        hasHandle: Boolean(account.handles[p]?.trim()),
      },
    ];
  });

  return {
    patch: { followers, posts, hashtags: nextHashtags, dataAsOf },
    platforms,
    hashtags: { updated, added, kept: account.hashtags.length - updated, skippedPosts },
    dataAsOf,
    raised: dataAsOf !== declared,
  };
}

export function applyStats(accountId: string, plan: ImportPlan) {
  useAccountStore.getState().updateAccount(accountId, plan.patch);
}

/* ---------- Template, prompt and download ---------- */

/* Placeholder dates ("YYYY-MM-DD") are invalid on purpose, so an untouched template imports nothing */
export function statsTemplate(account: Account): string {
  const platforms = activePlatforms(account);
  const use = platforms.length > 0 ? platforms : PLATFORMS;

  const followers: Record<string, number> = {};
  const posts: Record<string, unknown[]> = {};
  for (const p of use) {
    followers[p] = 0;
    posts[p] = [
      {
        caption: p === "yt" ? "Video title" : "Post caption",
        date: "YYYY-MM-DD",
        views: 0,
        likes: 0,
        comments: 0,
        ...(p === "yt" ? {} : { shares: 0, saves: 0 }),
        ...(p === "ig" ? { type: "Reel" } : {}),
        url: "https://...",
        cover: "https://...",
      },
    ];
  }

  const tags =
    account.hashtags.length > 0 ? account.hashtags.slice(0, 2).map((h) => h.tag) : ["yourhashtag"];
  const hashtags = tags.map((tag) => ({
    tag,
    posts: [
      { platform: "tt", creator: "@creator", views: 0, date: "YYYY-MM-DD", url: "https://..." },
    ],
  }));

  return JSON.stringify(
    { app: APP_ID, version: VERSION, dataAsOf: todayISO(), followers, posts, hashtags },
    null,
    2,
  );
}

export function claudePrompt(account: Account): string {
  const handles =
    activePlatforms(account)
      .map((p) => `${PLATFORM_META[p].name} @${account.handles[p]}`)
      .join(", ") || "(none yet)";
  const tags =
    account.hashtags
      .filter((h) => !h.paused)
      .map((h) => `#${h.tag}`)
      .join(", ") || "(none)";

  return [
    "Use the data we collected in this chat (Apify, Claude in Chrome or my exports) to build ONE JSON file for my dashboard.",
    "",
    `Account: ${account.name}`,
    `Handles: ${handles}`,
    `Hashtags to include: ${tags}`,
    "",
    "First, list in plain text any post with no view count or no image link, and leave those gaps empty. Never estimate or invent numbers.",
    "Then give me the JSON in a single code block, using exactly this layout:",
    "",
    statsTemplate(account),
    "",
    "Rules:",
    '- "dataAsOf" is today\'s date. All dates are YYYY-MM-DD.',
    '- Numbers are plain digits: no commas and no "1.2K".',
    "- Keep the latest 30 posts per platform. YouTube has no shares or saves, so leave those out.",
    '- For hashtags, give up to 30 top recent posts per hashtag from the last 90 days, with platform "tt" or "ig".',
    "- Leave out any platform, follower count or hashtag you have no data for.",
    "- Return nothing after the JSON.",
  ].join("\n");
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
