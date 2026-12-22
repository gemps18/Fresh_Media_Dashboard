import {
  LayoutDashboard,
  Layers,
  ListVideo,
  Lightbulb,
  Search,
  PenLine,
  Video,
  CalendarDays,
  ListTodo,
  Archive,
  CalendarClock,
  Handshake,
  History,
  TrendingUp,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { SectionId } from "@/types";

export interface NavItem {
  id: SectionId;
  labelKey: string;
  icon: LucideIcon;
}

export interface NavGroup {
  id: string;
  labelKey: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    id: "analytics",
    labelKey: "nav.groups.analytics",
    items: [
      { id: "overview", labelKey: "nav.overview", icon: LayoutDashboard },
      { id: "platforms", labelKey: "nav.platforms", icon: Layers },
      { id: "posts", labelKey: "nav.posts", icon: ListVideo },
    ],
  },
  {
    id: "planner",
    labelKey: "nav.groups.planner",
    items: [
      { id: "ideas", labelKey: "nav.ideas", icon: Lightbulb },
      { id: "research", labelKey: "nav.research", icon: Search },
      { id: "develop", labelKey: "nav.develop", icon: PenLine },
      { id: "film", labelKey: "nav.film", icon: Video },
      { id: "calendar", labelKey: "nav.calendar", icon: CalendarDays },
    ],
  },
  {
    id: "team",
    labelKey: "nav.groups.team",
    items: [
      { id: "todo", labelKey: "nav.todo", icon: ListTodo },
      { id: "bank", labelKey: "nav.bank", icon: Archive },
      { id: "schedule", labelKey: "nav.schedule", icon: CalendarClock },
      { id: "leads", labelKey: "nav.leads", icon: Handshake },
      { id: "changes", labelKey: "nav.changes", icon: History },
    ],
  },
  {
    id: "trends",
    labelKey: "nav.groups.trends",
    items: [{ id: "trends", labelKey: "nav.trends", icon: TrendingUp }],
  },
];

/* The group a section belongs to; Settings has none */
export const groupOf = (id: SectionId) =>
  navGroups.find((group) => group.items.some((item) => item.id === id))?.id;

/* Pinned at the bottom of the sidebar */
export const settingsItem: NavItem = {
  id: "settings",
  labelKey: "nav.settings",
  icon: Settings,
};

/* The four shortcuts in the phone's bottom bar; a fifth "More" button opens the full menu.
   Change the ids here to pick different shortcuts. */
export const mobileTabs: NavItem[] = [
  { id: "overview", labelKey: "nav.overview", icon: LayoutDashboard },
  { id: "posts", labelKey: "nav.posts", icon: ListVideo },
  { id: "trends", labelKey: "nav.groups.trends", icon: TrendingUp },
  { id: "ideas", labelKey: "nav.ideas", icon: Lightbulb },
];
