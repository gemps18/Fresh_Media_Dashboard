import type { Account } from "@/types";
import { todayISO } from "@/lib/dates";

/* What a brand-new browser starts with: one empty account.
   Add its handles in Settings, then import real stats. */
export const initialAccounts: Account[] = [
  {
    id: "fresh-media",
    name: "Fresh Media",
    niche: "Marketing agency",
    handles: {},
    postsPerWeekGoal: 5,
    dataAsOf: todayISO(),
    followers: {},
    posts: { tt: [], ig: [], yt: [] },
    hashtags: [],
  },
];
