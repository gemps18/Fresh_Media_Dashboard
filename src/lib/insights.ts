import type { Post } from "@/types";
import { hasViews } from "@/lib/stats";

export interface Insight {
  key: string;
  params: Record<string, string | number>;
}

export interface InsightFormat {
  num: (n: number) => string;
  dec: (n: number) => string;
  day: (mondayIndex: number) => string;
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/* Share of views that turned into a like, comment, share or save. Zero when there are no views. */
export const engagementRate = (p: Post) => {
  const views = p.views ?? 0;
  return views > 0 ? (p.likes + p.comments + (p.shares ?? 0) + (p.saves ?? 0)) / views : 0;
};

const weekdayIndex = (iso: string) => (new Date(`${iso}T00:00:00`).getDay() + 6) % 7;

/* Only posts that have a view count are analysed (Instagram photos and carousels are left out) */
export function platformInsights(all: Post[], f: InsightFormat) {
  const working: Insight[] = [];
  const notWorking: Insight[] = [];

  const posts = all.filter(hasViews);
  const avg = mean(posts.map((p) => p.views));
  if (posts.length < 5 || avg <= 0) return { working, notWorking };

  const sorted = [...posts].sort((a, b) => b.views - a.views);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  /* Best and worst weekday (only weekdays with at least 2 posts count) */
  const byDay: number[][] = Array.from({ length: 7 }, () => []);
  posts.forEach((p) => byDay[weekdayIndex(p.date)].push(p.views));
  const days = byDay.map((v, i) => ({ i, avg: mean(v), n: v.length })).filter((d) => d.n >= 2);
  const bestDay = days.length >= 3 ? days.reduce((a, b) => (b.avg > a.avg ? b : a)) : null;
  const worstDay = days.length >= 3 ? days.reduce((a, b) => (b.avg < a.avg ? b : a)) : null;

  /* Best and worst format */
  const byType = new Map<string, number[]>();
  posts.forEach((p) => {
    if (p.type) byType.set(p.type, [...(byType.get(p.type) ?? []), p.views]);
  });
  const types = [...byType]
    .filter(([, v]) => v.length >= 2)
    .map(([type, v]) => ({ type, avg: mean(v) }));
  const bestType = types.length >= 2 ? types.reduce((a, b) => (b.avg > a.avg ? b : a)) : null;
  const worstType = types.length >= 2 ? types.reduce((a, b) => (b.avg < a.avg ? b : a)) : null;

  const topEng = posts.reduce((a, b) => (engagementRate(b) > engagementRate(a) ? b : a));

  /* What's working */
  working.push({
    key: "bestPost",
    params: { caption: best.caption, views: f.num(best.views), times: f.dec(best.views / avg) },
  });
  if (bestDay)
    working.push({
      key: "bestDay",
      params: { day: f.day(bestDay.i), views: f.num(Math.round(bestDay.avg)) },
    });
  if (bestType)
    working.push({
      key: "bestFormat",
      params: { type: bestType.type, views: f.num(Math.round(bestType.avg)) },
    });
  if (topEng.id !== best.id)
    working.push({
      key: "topEngagement",
      params: { caption: topEng.caption, rate: f.dec(engagementRate(topEng) * 100) },
    });

  /* What's not */
  notWorking.push({
    key: "worstPost",
    params: {
      caption: worst.caption,
      views: f.num(worst.views),
      pct: f.num(Math.round((worst.views / avg) * 100)),
    },
  });
  const med = median(posts.map((p) => p.views));
  if (med < avg * 0.75)
    notWorking.push({
      key: "hitsCarry",
      params: { median: f.num(Math.round(med)), avg: f.num(Math.round(avg)) },
    });
  if (worstDay && bestDay && worstDay.i !== bestDay.i)
    notWorking.push({
      key: "worstDay",
      params: { day: f.day(worstDay.i), views: f.num(Math.round(worstDay.avg)) },
    });
  if (worstType && bestType && worstType.type !== bestType.type)
    notWorking.push({
      key: "weakFormat",
      params: { type: worstType.type, views: f.num(Math.round(worstType.avg)) },
    });

  return { working, notWorking };
}
