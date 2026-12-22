import { create } from "zustand";
import { persist } from "zustand/middleware";
import { groupOf } from "@/config/navigation";
import type { SectionId } from "@/types";

type Theme = "light" | "dark";

/* Adds the group that holds this section, so opening a page also opens its group */
function withGroupOf(open: string[], id: SectionId): string[] {
  const group = groupOf(id);
  return group && !open.includes(group) ? [...open, group] : open;
}

interface UiState {
  activeSection: SectionId;
  sidebarCollapsed: boolean;
  openNavGroups: string[]; // the sidebar groups that show their pages
  mobileMenuOpen: boolean;
  theme: Theme;
  selectedIdeaId: string | null;
  setSection: (id: SectionId) => void;
  toggleSidebar: () => void;
  toggleNavGroup: (id: string) => void;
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
      openNavGroups: withGroupOf([], "overview"),
      mobileMenuOpen: false,
      theme: "light",
      selectedIdeaId: null,
      openTaskId: null,
      openLeadId: null,
      setOpenTask: (id) => set({ openTaskId: id }),
      setOpenLead: (id) => set({ openLeadId: id }),
      postsQuery: "",
      setPostsQuery: (q) => set({ postsQuery: q }),
      setSection: (id) =>
        set((s) => ({
          activeSection: id,
          mobileMenuOpen: false,
          openNavGroups: withGroupOf(s.openNavGroups, id),
        })),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      toggleNavGroup: (id) =>
        set((s) => ({
          openNavGroups: s.openNavGroups.includes(id)
            ? s.openNavGroups.filter((g) => g !== id)
            : [...s.openNavGroups, id],
        })),
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "light" ? "dark" : "light" })),
      setSelectedIdea: (id) => set({ selectedIdeaId: id }),
    }),
    {
      name: "fmd-ui",
      partialize: (s) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        openNavGroups: s.openNavGroups,
        activeSection: s.activeSection,
        selectedIdeaId: s.selectedIdeaId,
      }),
      /* Settings saved before groups could close have no list, so start with the current page's group */
      merge: (saved, current) => {
        const stored = saved as Partial<UiState> | undefined;
        const state = { ...current, ...stored };
        return {
          ...state,
          openNavGroups: stored?.openNavGroups ?? withGroupOf([], state.activeSection),
        };
      },
    },
  ),
);
