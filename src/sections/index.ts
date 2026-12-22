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
import Todo from "./team/Todo";
import IdeasBank from "./team/IdeasBank";
import TeamCalendar from "./team/TeamCalendar";
import Leads from "./team/Leads";
import ChangeLog from "./team/ChangeLog";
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
  todo: Todo,
  bank: IdeasBank,
  schedule: TeamCalendar,
  leads: Leads,
  changes: ChangeLog,
  trends: TrendingTopics,
  settings: Settings,
};
