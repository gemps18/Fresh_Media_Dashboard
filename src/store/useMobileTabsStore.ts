import { create } from "zustand";
import { cleanMobileTabs, sectionItems } from "@/config/navigation";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import type { SectionId } from "@/types";

/* The sections each person chose for the phone's bottom bar. They are kept with the login, like the
   notifications a person has seen, so a choice made on the computer also shows on the phone. */
const KEY = "mobile_tabs";

interface MobileTabsState {
  userId: string; // whose choice this is, so the next person to sign in here doesn't get it
  tabs: unknown; // newer than the copy in the session, which can be up to an hour old
  status: "idle" | "saving" | "saved" | "error";
}

export const useMobileTabsStore = create<MobileTabsState>(() => ({
  userId: "",
  tabs: undefined,
  status: "idle",
}));

const currentUser = () => useAuthStore.getState().session?.user.id ?? "";

let latest = 0; // the newest change, so answers to older requests are ignored
let queue: Promise<unknown> = Promise.resolve();

/* Shows the choice right away and saves it. Saves wait for each other, so the last one wins. */
export function saveMobileTabs(tabs: SectionId[]) {
  const userId = currentUser();
  if (!supabase || !userId) return;
  const { auth } = supabase;
  const change = ++latest;
  useMobileTabsStore.setState({ userId, tabs, status: "saving" });
  queue = queue.then(async () => {
    if (change !== latest || currentUser() !== userId) return;
    const saved = await auth.updateUser({ data: { [KEY]: tabs } }).then(
      ({ error }) => !error,
      () => false,
    );
    if (change === latest) useMobileTabsStore.setState({ status: saved ? "saved" : "error" });
  });
}

/* Picks up a choice made on another device */
export async function refreshMobileTabs() {
  const userId = currentUser();
  if (!supabase || !userId) return;
  const { status } = useMobileTabsStore.getState();
  if (status === "saving" || status === "error") return; // not stored yet, so the server's is older
  const before = latest;
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (before !== latest || data.user?.id !== userId) return;
  useMobileTabsStore.setState({ userId, tabs: data.user.user_metadata[KEY] });
}

export function useMobileTabs() {
  const user = useAuthStore((s) => s.session?.user);
  const own = useMobileTabsStore((s) => s.userId === user?.id);
  const tabs = useMobileTabsStore((s) => s.tabs);
  return cleanMobileTabs(own ? tabs : user?.user_metadata[KEY]).map((id) => sectionItems[id]);
}
