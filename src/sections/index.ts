import type { ComponentType } from "react";
import type { SectionId } from "@/types";

type PageModule = { default: ComponentType };

/* import() keeps each page in its own file, so signing in doesn't download all of them */
const importers: Record<SectionId, () => Promise<PageModule>> = {
  overview: () => import("./analytics/Overview"),
  platforms: () => import("./analytics/Platforms"),
  posts: () => import("./analytics/Posts"),
  ideas: () => import("./planning/Ideas"),
  research: () => import("./planning/Research"),
  develop: () => import("./planning/Develop"),
  film: () => import("./planning/Film"),
  calendar: () => import("./planning/Calendar"),
  todo: () => import("./team/Todo"),
  bank: () => import("./team/IdeasBank"),
  schedule: () => import("./team/TeamCalendar"),
  leads: () => import("./team/Leads"),
  changes: () => import("./team/ChangeLog"),
  trends: () => import("./trends/TrendingTopics"),
  settings: () => import("./settings/Settings"),
};

const loaded = new Map<SectionId, ComponentType>();

/* The browser may remember a section that no longer exists */
export const knownSection = (id: SectionId): SectionId => (id in importers ? id : "overview");

/* The page if it has already been downloaded, so it can be shown without a loading message */
export const loadedSection = (id: SectionId) => loaded.get(id);

export async function loadSection(id: SectionId): Promise<ComponentType> {
  const page = (await importers[id]()).default;
  loaded.set(id, page);
  return page;
}

/* Downloads the other pages one by one. Opening them is then instant, and a dashboard that
   stays open while a new version goes live already has the pages of its own version. */
export async function loadRemainingSections() {
  for (const id of Object.keys(importers) as SectionId[]) {
    if (loaded.has(id)) continue;
    try {
      await loadSection(id);
    } catch {
      return; // offline or replaced by a new version: opening the page explains it
    }
  }
}
