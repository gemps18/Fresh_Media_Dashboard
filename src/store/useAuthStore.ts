import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface AuthState {
  session: Session | null;
  ready: boolean; // false until we know whether someone is signed in
}

export const useAuthStore = create<AuthState>(() => ({
  session: null,
  ready: !supabase,
}));

/* Call once at startup. It lasts as long as the page does, so there is nothing to clean up. */
export function startAuth() {
  if (!supabase) return;
  void supabase.auth.getSession().then(({ data }) => {
    useAuthStore.setState({ session: data.session, ready: true });
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    useAuthStore.setState({ session, ready: true });
  });
}
