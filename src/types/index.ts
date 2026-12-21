export type Platform = "tt" | "ig" | "yt";

export type SectionId =
  | "overview"
  | "platforms"
  | "posts"
  | "ideas"
  | "research"
  | "develop"
  | "film"
  | "calendar"
  | "trends"
  | "settings";

/* ---------- Stats (replaced on each refresh) ---------- */

export interface Post {
  id: string;
  caption: string;
  date: string; // YYYY-MM-DD
  views?: number; // not every post has views (Instagram photos and carousels)
  likes: number;
  comments: number;
  shares?: number;
  saves?: number;
  type?: string; // Reel, carousel, photo...
  cover?: string;
  url: string;
}

export interface HashtagPost {
  platform: Platform;
  creator: string;
  views: number;
  date: string; // YYYY-MM-DD
  url: string;
}

export interface TrackedHashtag {
  tag: string;
  platforms: Platform[];
  paused: boolean;
  posts: HashtagPost[];
}

export interface Account {
  id: string;
  name: string;
  niche: string;
  handles: Partial<Record<Platform, string>>;
  postsPerWeekGoal: number;
  dataAsOf: string; // YYYY-MM-DD
  followers: Partial<Record<Platform, number>>;
  posts: Record<Platform, Post[]>;
  hashtags: TrackedHashtag[];
  notionUrl?: string;
}

/* ---------- Planner work (saved separately) ---------- */

export type Priority = "high" | "medium" | "low";

export type Stage =
  "idea" | "scripting" | "needToFilm" | "filming" | "editing" | "review" | "posted";

export type ResearchKind = "inspiration" | "competitor" | "question" | "keyword" | "hook";

export interface ResearchItem {
  id: string;
  kind: ResearchKind;
  text: string;
  url?: string;
}

export interface Shot {
  id: string;
  text: string;
  done: boolean;
}

export interface Idea {
  id: string;
  accountId: string;
  title: string;
  hook: string;
  platforms: Platform[];
  priority: Priority;
  stage: Stage;
  tags: string[];
  dueDate?: string;
  filmDate?: string; // YYYY-MM-DD
  postDate?: string; // YYYY-MM-DD
  research: ResearchItem[];
  script: { hook: string; main: string; cta: string };
  caption: string;
  shots: Shot[];
  createdAt: string;
}
