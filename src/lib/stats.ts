import type { Account, Platform, Post } from "@/types";

export const PLATFORMS: Platform[] = ["tt", "ig", "yt"];
export type PostWithPlatform = Post & { platform: Platform };

const DAY = 86_400_000;
const parseDay = (iso: string) => new Date(`${iso}T00:00:00`);

/* Platforms this account uses: those with a handle */
export const activePlatforms = (a: Account) =>
  PLATFORMS.filter((p) => Boolean(a.handles[p]?.trim()));

export const allPosts = (a: Account): PostWithPlatform[] =>
  activePlatforms(a).flatMap((p) => a.posts[p].map((post) => ({ ...post, platform: p })));

/* Posts that have a view count (Instagram photos and carousels don't) */
export const hasViews = <T extends { views?: number }>(p: T): p is T & { views: number } =>
  p.views !== undefined;

/* How many days before "data as of" the post was published */
const daysAgo = (a: Account, post: Post) =>
  Math.round((parseDay(a.dataAsOf).getTime() - parseDay(post.date).getTime()) / DAY);

/* Views per week for the last N weeks, oldest first. Posts without views add nothing. */
export function viewsByWeek(a: Account, weeks = 8) {
  const rows = Array.from({ length: weeks }, (_, i) => {
    const d = parseDay(a.dataAsOf);
    d.setDate(d.getDate() - ((weeks - 1 - i) * 7 + 6));
    return { start: d.getTime(), views: { tt: 0, ig: 0, yt: 0 } as Record<Platform, number> };
  });
  for (const p of allPosts(a)) {
    if (!hasViews(p)) continue;
    const d = daysAgo(a, p);
    if (d < 0) continue;
    const idx = Math.floor(d / 7);
    if (idx < weeks) rows[weeks - 1 - idx].views[p.platform] += p.views;
  }
  return rows;
}

/* Average views per post for Monday..Sunday, counting only posts that have views */
export function avgViewsByWeekday(a: Account) {
  const sums = Array<number>(7).fill(0);
  const counts = Array<number>(7).fill(0);
  for (const p of allPosts(a)) {
    if (!hasViews(p)) continue;
    const dow = (parseDay(p.date).getDay() + 6) % 7;
    sums[dow] += p.views;
    counts[dow] += 1;
  }
  return sums.map((s, i) => (counts[i] ? Math.round(s / counts[i]) : 0));
}

/* Every post counts here, with or without views */
export const postsInLastDays = (a: Account, days: number) =>
  allPosts(a).filter((p) => {
    const d = daysAgo(a, p);
    return d >= 0 && d < days;
  }).length;

export const viewsInLastDays = (a: Account, days: number) =>
  allPosts(a).reduce((sum, p) => {
    const d = daysAgo(a, p);
    return d >= 0 && d < days ? sum + (p.views ?? 0) : sum;
  }, 0);

export const topPosts = (a: Account, n = 5) =>
  allPosts(a)
    .filter(hasViews)
    .sort((x, y) => y.views - x.views)
    .slice(0, n);
