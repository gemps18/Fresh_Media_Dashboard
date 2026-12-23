import { create } from "zustand";
import type { HelpTopicId } from "@/config/help";

interface HelpState {
  panelOpen: boolean;
  topic: HelpTopicId | null; // null shows the list of topics
  touring: boolean;
  openHelp: (topic: HelpTopicId | null) => void;
  showTopic: (topic: HelpTopicId | null) => void;
  closeHelp: () => void;
  startTour: () => void;
  endTour: () => void;
}

export const useHelpStore = create<HelpState>()((set) => ({
  panelOpen: false,
  topic: null,
  touring: false,
  openHelp: (topic) => set({ panelOpen: true, topic }),
  showTopic: (topic) => set({ topic }),
  closeHelp: () => set({ panelOpen: false }),
  startTour: () => set({ panelOpen: false, touring: true }),
  endTour: () => set({ touring: false }),
}));
