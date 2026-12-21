import { create } from "zustand";

/* One scraper run, as the refresh_jobs table stores it */
export interface RefreshJob {
  id: string;
  kind: "details" | "posts";
  account_ids: string[];
  status: "running" | "ingesting" | "ingested" | "failed";
  source: "manual" | "schedule";
  started_at: string;
  finished_at: string | null;
  error: string | null;
}

/* Something to tell the person about their last click, per account */
export type RefreshNotice = { kind: "cooldown" | "noHandle" } | { kind: "error"; text: string };

interface RefreshState {
  jobs: RefreshJob[]; // recent jobs, newest first
  loadedAt: number; // when jobs were last read, 0 = never
  starting: Record<string, boolean>; // accounts whose Refresh click is being sent
  notices: Record<string, RefreshNotice | undefined>;
}

export const useRefreshStore = create<RefreshState>()(() => ({
  jobs: [],
  loadedAt: 0,
  starting: {},
  notices: {},
}));

export const isActiveJob = (job: RefreshJob) =>
  job.status === "running" || job.status === "ingesting";
