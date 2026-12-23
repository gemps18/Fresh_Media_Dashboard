import { useEffect } from "react";
import HelpPanel from "./HelpPanel";
import Tour from "./Tour";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useHelpStore } from "@/store/useHelpStore";

/* Kept with the login, like the notifications a person has seen, so the tour starts by itself
   only once per person and not once per device */
const SEEN = "tour_seen_at";

/* Shows the tour on someone's first visit, and the help panel when it is opened from the top bar */
export default function HelpCenter() {
  const userId = useAuthStore((s) => s.session?.user.id);
  const touring = useHelpStore((s) => s.touring);
  const startTour = useHelpStore((s) => s.startTour);
  const endTour = useHelpStore((s) => s.endTour);

  useEffect(() => {
    if (!userId || !supabase) return;
    if (useAuthStore.getState().session?.user.user_metadata[SEEN]) return;
    /* This browser may have signed in before the tour was seen on another device, so ask the
       server. Without an answer the tour waits for the next visit. */
    let active = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active && data.user && !data.user.user_metadata[SEEN]) startTour();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId, startTour]);

  /* Signing out or switching users never leaves a tour or a panel open for the next person */
  useEffect(
    () => () => {
      useHelpStore.setState({ touring: false, panelOpen: false });
    },
    [],
  );

  /* Leaving early counts too: the help button can start it again. If saving fails, the tour
     only comes back on the next visit. */
  const onEnd = () => {
    endTour();
    supabase?.auth
      .updateUser({ data: { [SEEN]: new Date().toISOString() } })
      .catch(() => undefined);
  };

  return (
    <>
      <HelpPanel />
      {touring && <Tour onEnd={onEnd} />}
    </>
  );
}
