import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface AuthState {
  session: Session | null;
  ready: boolean; // false until we know whether someone is signed in
  recovering: boolean; // opened from a reset email, and still has to choose a new password
  linkFailed: boolean; // the link in the email was used before, or is too old
}

/* Remembers an unfinished reset if the page is reloaded. Only for this tab. */
const RECOVERY_KEY = "fresh-media-recovery";

export const useAuthStore = create<AuthState>(() => ({
  session: null,
  ready: !supabase,
  recovering: false,
  linkFailed: false,
}));

export function endRecovery() {
  sessionStorage.removeItem(RECOVERY_KEY);
  useAuthStore.setState({ recovering: false });
}

/* Call once at startup. It lasts as long as the page does, so there is nothing to clean up. */
export async function startAuth() {
  if (!supabase) return;
  /* Links from emails carry their result after the # in the address. Supabase clears it, so read it first. */
  const link = new URLSearchParams(window.location.hash.slice(1));
  const isReset = link.get("type") === "recovery" && link.has("access_token");
  const isBroken = link.has("error_code") || link.has("error");

  /* Supabase checks the link with the server here, so a made-up address can't start a reset */
  const { error } = await supabase.auth.initialize();
  if (isReset && !error) sessionStorage.setItem(RECOVERY_KEY, "1");
  const linkFailed = isBroken || (isReset && error !== null);
  if (linkFailed) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  const { data } = await supabase.auth.getSession();
  if (!data.session) sessionStorage.removeItem(RECOVERY_KEY);
  useAuthStore.setState({
    session: data.session,
    recovering: sessionStorage.getItem(RECOVERY_KEY) !== null,
    linkFailed: linkFailed && !data.session, // no use to someone who is already signed in
    ready: true,
  });
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") endRecovery();
    useAuthStore.setState(session ? { session, linkFailed: false } : { session });
  });
}
