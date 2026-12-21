import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SectionId } from "@/types";

type Theme = "light" | "dark";

interface UiState {
  activeSection: SectionId;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  theme: Theme;
  selectedIdeaId: string | null;
  setSection: (id: SectionId) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleTheme: () => void;
  setSelectedIdea: (id: string | null) => void;
  openTaskId: string | null; // the task or lead whose side panel is open
  openLeadId: string | null;
  setOpenTask: (id: string | null) => void;
  setOpenLead: (id: string | null) => void;
  postsQuery: string;
  setPostsQuery: (q: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      activeSection: "overview",
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      theme: "light",
      selectedIdeaId: null,
      openTaskId: null,
      openLeadId: null,
      setOpenTask: (id) => set({ openTaskId: id }),
      setOpenLead: (id) => set({ openLeadId: id }),
      postsQuery: "",
      setPostsQuery: (q) => set({ postsQuery: q }),
      setSection: (id) => set({ activeSection: id, mobileMenuOpen: false }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "light" ? "dark" : "light" })),
      setSelectedIdea: (id) => set({ selectedIdeaId: id }),
    }),
    {
      name: "fmd-ui",
      partialize: (s) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        activeSection: s.activeSection,
        selectedIdeaId: s.selectedIdeaId,
      }),
    },
  ),
);
