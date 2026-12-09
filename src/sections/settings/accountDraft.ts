import type { Account, Platform } from "@/types";

export interface Draft {
  name: string;
  niche: string;
  handles: Record<Platform, string>;
  goal: string;
  notion: string;
}

export type DraftError = "name" | "handle" | "goal" | "notion";

export interface ParsedDraft {
  name: string;
  niche: string;
  handles: Account["handles"];
  postsPerWeekGoal: number;
  notionUrl: string | undefined;
}

export type DraftResult =
  | { kind: "ok"; value: ParsedDraft }
  | { kind: "error"; error: DraftError };

const PLATFORM_LIST: Platform[] = ["tt", "ig", "yt"];

export const emptyDraft = (): Draft => ({
  name: "",
  niche: "",
  handles: { tt: "", ig: "", yt: "" },
  goal: "5",
  notion: "",
});

export const draftFromAccount = (a: Account): Draft => ({
  name: a.name,
  niche: a.niche,
  handles: { tt: a.handles.tt ?? "", ig: a.handles.ig ?? "", yt: a.handles.yt ?? "" },
  goal: String(a.postsPerWeekGoal),
  notion: a.notionUrl ?? "",
});

/* "@ fresh media" becomes "freshmedia" */
export const cleanHandle = (s: string) => s.replace(/\s+/g, "").replace(/^@+/, "");

export function parseDraft(d: Draft): DraftResult {
  const name = d.name.trim();
  if (!name) return { kind: "error", error: "name" };

  const handles: Account["handles"] = {};
  for (const p of PLATFORM_LIST) {
    const handle = cleanHandle(d.handles[p]);
    if (handle) handles[p] = handle;
  }
  if (Object.keys(handles).length === 0) return { kind: "error", error: "handle" };

  const goal = Number(d.goal);
  if (!Number.isInteger(goal) || goal < 1 || goal > 50) return { kind: "error", error: "goal" };

  let notionUrl: string | undefined;
  const raw = d.notion.trim();
  if (raw) {
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (url.protocol !== "https:") throw new Error("not https");
      notionUrl = url.href;
    } catch {
      return { kind: "error", error: "notion" };
    }
  }

  return {
    kind: "ok",
    value: { name, niche: d.niche.trim(), handles, postsPerWeekGoal: goal, notionUrl },
  };
}