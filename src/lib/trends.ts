import type { Account, HashtagPost, Platform } from "@/types";

export type TrendPlatformFilter = "all" | "tt" | "ig";
export type TrendDays = 7 | 30 | 90;

export interface HashtagStat {
  tag: string;
  platforms: Platform[];
  views: number;
  postCount: number;
  hasAnyPosts: boolean;
}

export interface TrendPost extends HashtagPost {
  tag: string;
}

export interface Creator {
  creator: string;
  platform: Platform;
  views: number;
  postCount: number;
}

const DAY = 86_400_000;
const parseDay = (iso: string) => new Date(`${iso}T00:00:00`).getTime();

export function trendData(
  account: Account,
  opts: { query: string; platform: TrendPlatformFilter; days: TrendDays },
) {
  const q = opts.query.trim().replace(/^#+/, "").toLowerCase();
  const asOf = parseDay(account.dataAsOf);

  const hashtags: HashtagStat[] = [];
  const posts: TrendPost[] = [];

  for (const h of account.hashtags) {
    if (h.paused) continue;
    if (opts.platform !== "all" && !h.platforms.includes(opts.platform)) continue;

    const tagMatches = !q || h.tag.toLowerCase().includes(q);
    const matching = h.posts.filter((p) => {
      const age = Math.round((asOf - parseDay(p.date)) / DAY);
      return (
        age >= 0 &&
        age < opts.days &&
        h.platforms.includes(p.platform) &&
        (opts.platform === "all" || p.platform === opts.platform) &&
        (tagMatches || p.creator.toLowerCase().includes(q))
      );
    });

    if (!tagMatches && matching.length === 0) continue;

    hashtags.push({
      tag: h.tag,
      platforms: h.platforms,
      views: matching.reduce((sum, p) => sum + p.views, 0),
      postCount: matching.length,
      hasAnyPosts: h.posts.length > 0,
    });
    posts.push(...matching.map((p) => ({ ...p, tag: h.tag })));
  }

  hashtags.sort((a, b) => b.views - a.views);
  const topPosts = [...posts].sort((a, b) => b.views - a.views).slice(0, 10);

  const byCreator = new Map<string, Creator>();
  for (const p of posts) {
    const key = `${p.creator}|${p.platform}`;
    const c = byCreator.get(key) ?? {
      creator: p.creator,
      platform: p.platform,
      views: 0,
      postCount: 0,
    };
    c.views += p.views;
    c.postCount += 1;
    byCreator.set(key, c);
  }
  const topCreators = [...byCreator.values()].sort((a, b) => b.views - a.views).slice(0, 10);

  return { hashtags, topPosts, topCreators };
}
