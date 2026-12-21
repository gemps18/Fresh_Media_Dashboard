import { todayISO } from "@/lib/dates";
import { useAccountStore } from "@/store/useAccountStore";
import { useLeadStore } from "@/store/useLeadStore";
import type { Account, Lead, LeadStage } from "@/types";

export const LEAD_STAGES: LeadStage[] = [
  "outreach",
  "discussion",
  "negotiating",
  "signed",
  "declined",
];

export const LEAD_STAGE_COLOR: Record<LeadStage, string> = {
  outreach: "var(--muted)",
  discussion: "var(--primary)",
  negotiating: "var(--warning)",
  signed: "var(--success)",
  declined: "var(--danger)",
};

/* Still being worked on: neither signed nor declined */
export const isOpen = (lead: Lead) => lead.stage !== "signed" && lead.stage !== "declined";

export const totalValue = (leads: Lead[]) => leads.reduce((sum, x) => sum + (x.value ?? 0), 0);

/* Earliest next action first; leads without a date go last, latest update first */
export const sortLeads = (leads: Lead[]) =>
  [...leads].sort((a, b) => {
    if (a.nextActionDate !== b.nextActionDate) {
      if (!a.nextActionDate) return 1;
      if (!b.nextActionDate) return -1;
      return a.nextActionDate.localeCompare(b.nextActionDate);
    }
    return b.lastUpdate.localeCompare(a.lastUpdate);
  });

/* The client a lead became. Missing if it never moved, or if that client was removed since. */
export const clientOf = (lead: Lead, accounts: Account[]) =>
  accounts.find((a) => a.id === lead.accountId);

/* A client that already has the lead's name, so moving the lead doesn't create it twice */
export const sameNameClient = (lead: Lead, accounts: Account[]) => {
  const name = lead.name.trim().toLowerCase();
  return accounts.find((a) => a.name.trim().toLowerCase() === name);
};

/* Makes the lead a client, or links it to the client that already has its name */
export function moveToClients(lead: Lead) {
  const name = lead.name.trim();
  if (!name) return;
  const { accounts, addAccount } = useAccountStore.getState();
  let accountId = (clientOf(lead, accounts) ?? sameNameClient(lead, accounts))?.id;
  if (!accountId) {
    /* The id comes from the lead: two people moving it at once still create a single client */
    accountId = `lead-${lead.id}`;
    addAccount({
      id: accountId,
      name,
      niche: "",
      handles: {},
      postsPerWeekGoal: 5,
      dataAsOf: todayISO(),
      followers: {},
      posts: { tt: [], ig: [], yt: [] },
      hashtags: [],
    });
  }
  useLeadStore.getState().updateLead(lead.id, { accountId });
}

/* Text from a number field; empty, negative or unreadable means no value */
export function parseValue(text: string) {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined;
}
