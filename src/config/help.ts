import {
  Bell,
  CloudCheck,
  KeyRound,
  Smartphone,
  SunMoon,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { navGroups, settingsItem } from "@/config/navigation";
import type { SectionId } from "@/types";

/* The texts are in the locale files: help.topics.<id> for the guides, tour.steps.<id> for the tour.
   A new section needs a guide there in all three languages. */

/* Features that aren't a page of their own */
const GENERAL_TOPICS = [
  { id: "clients", icon: UsersRound },
  { id: "saving", icon: CloudCheck },
  { id: "notifications", icon: Bell },
  { id: "display", icon: SunMoon },
  { id: "mobileTabs", icon: Smartphone },
  { id: "password", icon: KeyRound },
] as const;

export type HelpTopicId = SectionId | (typeof GENERAL_TOPICS)[number]["id"];

export interface HelpTopic {
  id: HelpTopicId;
  icon: LucideIcon;
  labelKey: string;
  section: SectionId; // the page to open from the guide
  anchor?: string; // the id of the part of that page to scroll to
}

export interface HelpGroup {
  id: string;
  labelKey: string;
  topics: HelpTopic[];
}

const pageTopic = (item: { id: SectionId; icon: LucideIcon; labelKey: string }): HelpTopic => ({
  ...item,
  section: item.id,
});

export const helpGroups: HelpGroup[] = [
  {
    id: "general",
    labelKey: "help.general",
    topics: GENERAL_TOPICS.map(({ id, icon }) => ({
      id,
      icon,
      labelKey: `help.topics.${id}.title`,
      section: "settings",
      anchor: id === "mobileTabs" ? "mobile-tabs" : undefined,
    })),
  },
  ...navGroups.map((group) => ({
    id: group.id,
    labelKey: group.labelKey,
    topics: group.items.map(pageTopic),
  })),
  { id: "settings", labelKey: settingsItem.labelKey, topics: [pageTopic(settingsItem)] },
];

export const helpTopics = helpGroups.flatMap((group) => group.topics);

/* Only these general guides have something to open: it is in Settings */
export const opensPage = (topic: HelpTopic) =>
  topic.id === topic.section || ["clients", "mobileTabs", "password"].includes(topic.id);

export interface TourStep {
  id: string;
  target?: string; // the data-tour value of the element to point at; without one the card is centered
  place?: "sidebar" | "topbar" | "bottombar";
  group?: string; // the sidebar group to open for this step
}

export const tourSteps: TourStep[] = [
  { id: "welcome" },
  { id: "clients", target: "clients", place: "sidebar" },
  ...navGroups.map((group): TourStep => ({
    id: group.id,
    target: `group-${group.id}`,
    place: "sidebar",
    group: group.id,
  })),
  { id: "settings", target: "settings", place: "sidebar" },
  /* Computers have no bottom bar, so there the card is centered */
  { id: "mobileTabs", target: "mobile-tabs", place: "bottombar" },
  { id: "saving", target: "saving", place: "topbar" },
  { id: "notifications", target: "notifications", place: "topbar" },
  { id: "help", target: "help", place: "topbar" },
];
