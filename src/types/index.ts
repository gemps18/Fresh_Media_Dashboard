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
  | "todo"
  | "bank"
  | "schedule"
  | "leads"
  | "changes"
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
  cover?: string; // link to a small image, filled in by the automatic refresh or a stats file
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
  format: string; // Reel, carousel, skit...
  sound: string; // song or sound
  referenceUrl?: string; // the video or post that inspired it
  why: string; // why it would work for this client
  createdBy?: string; // a TeamMember id; missing on ideas from before the ideas bank
  createdAt: string;
}

/* ---------- Team work ---------- */

export interface TeamMember {
  id: string; // the person's login id
  email: string;
  name: string;
}

export interface Task {
  id: string;
  accountId: string; // the client it is for (your own brand is an account too)
  title: string;
  details: string;
  assigneeId?: string; // a TeamMember id
  assignedBy?: string; // the TeamMember who chose the assignee
  assignedAt?: string; // when they did
  dueDate?: string; // YYYY-MM-DD
  rescheduledAt?: string; // when someone other than the assignee last changed the deadline
  done: boolean;
  doneAt?: string;
  createdBy?: string; // a TeamMember id
  createdAt: string;
}

export type EventKind = "team" | "meeting" | "client" | "shoot";

export interface TeamEvent {
  id: string;
  kind: EventKind;
  title: string;
  accountId?: string; // the client it is for; missing for the team's own meetings
  date: string; // YYYY-MM-DD, the first date when it repeats
  start?: string; // HH:MM; missing for all-day events
  end?: string; // HH:MM
  timeZone: string; // the zone that date, start and end are written in
  weekly: boolean;
  until?: string; // YYYY-MM-DD, the last possible date when it repeats
  skipped: string[]; // dates of a weekly event that don't happen
  attendeeIds: string[]; // TeamMember ids; empty means the whole team
  meetUrl?: string;
  location: string;
  notes: string;
  createdBy?: string; // a TeamMember id
  createdAt: string;
}

export type LeadStage = "outreach" | "discussion" | "negotiating" | "signed" | "declined";

export interface Lead {
  id: string;
  name: string; // the potential client
  contact: string; // who to talk to, and how
  stage: LeadStage;
  value?: number; // estimated, in euros
  firstContact?: string; // YYYY-MM-DD
  lastUpdate: string; // the moment of the last change, set automatically
  nextAction: string;
  nextActionDate?: string; // YYYY-MM-DD
  notes: string;
  accountId?: string; // the client it became; that client may have been removed since
  createdBy?: string; // a TeamMember id
  createdAt: string;
}
