import type { ComponentType } from "react";
import type { SectionId } from "@/types";
import Overview from "./analytics/Overview";
import Platforms from "./analytics/Platforms";
import Posts from "./analytics/Posts";
import Ideas from "./planning/Ideas";
import Research from "./planning/Research";
import Develop from "./planning/Develop";
import Film from "./planning/Film";
import Calendar from "./planning/Calendar";
import TrendingTopics from "./trends/TrendingTopics";
import Settings from "./settings/Settings";

export const sections: Record<SectionId, ComponentType> = {
  overview: Overview,
  platforms: Platforms,
  posts: Posts,
  ideas: Ideas,
  research: Research,
  develop: Develop,
  film: Film,
  calendar: Calendar,
  trends: TrendingTopics,
  settings: Settings,
};
