import type { Platform, Post } from "@/types";
import type { HashtagPost } from "@/types";

/* Small seeded random generator, so the sample data is the same on every load */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const captions = [
  "5 hooks that stop the scroll",
  "Behind the scenes of a client shoot",
  "Why your reels aren't getting views",
  "How we plan a month of content in one hour",
  "3 mistakes small brands make on TikTok",
  "Before and after: a profile makeover",
  "What a good content brief looks like",
  "Our favorite free editing tools",
  "Posting times: myth or real?",
  "Turning one video into five posts",
  "Client results: 30 days of consistency",
  "Answering your most asked questions",
];

const igTypes = ["Reel", "Carousel", "Photo"];

function shiftDay(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function makePosts(
  platform: Platform,
  seed: number,
  endDate: string,
  scale: number,
  count = 30,
): Post[] {
  const rand = rng(seed);
  return Array.from({ length: count }, (_, i) => {
    const boost = rand() > 0.88 ? 3.5 : 1; // an occasional hit
    const views = Math.round(scale * (0.35 + rand() * 1.3) * boost);
    const likes = Math.round(views * (0.04 + rand() * 0.06));
    const comments = Math.round(likes * (0.04 + rand() * 0.08));
    const social = platform !== "yt";
    return {
      id: `${platform}-${seed}-${i}`,
      caption: captions[(i + seed) % captions.length],
      date: shiftDay(endDate, Math.floor(i * 4 + rand() * 4)),
      views,
      likes,
      comments,
      shares: social ? Math.round(likes * (0.05 + rand() * 0.1)) : undefined,
      saves: social ? Math.round(likes * (0.1 + rand() * 0.2)) : undefined,
      type: platform === "ig" ? igTypes[Math.floor(rand() * igTypes.length)] : undefined,
      url: "#",
    };
  });
}

const creators = [
  "@glowwithmia",
  "@thecontentlab",
  "@urbanfeed",
  "@dailydose.studio",
  "@marketingmaya",
  "@pixelandpine",
  "@brandbuilder",
  "@scrollstoppers",
  "@nina.creates",
  "@hookhaus",
  "@thesocialdesk",
  "@loopandlight",
];

/* Top recent posts for one hashtag, spread over the last 90 days */
export function makeHashtagPosts(
  platforms: Platform[],
  seed: number,
  endDate: string,
  scale: number,
  perPlatform = 12,
): HashtagPost[] {
  return platforms.flatMap((platform, pi) => {
    const rand = rng(seed * 31 + pi * 7 + 5);
    return Array.from({ length: perPlatform }, () => {
      const boost = rand() > 0.85 ? 3 : 1;
      return {
        platform,
        creator: creators[Math.floor(rand() * creators.length)],
        views: Math.round(scale * (0.2 + rand() * 1.5) * boost),
        date: shiftDay(endDate, Math.floor(rand() * 90)),
        url: "#",
      };
    });
  });
}
