import { create } from "zustand";
import type { Account } from "@/types";

/* Which account you have open is a personal choice, so it stays in this browser only */
const ACTIVE_KEY = "fmd-active-account";

const readActive = () => {
  try {
    return localStorage.getItem(ACTIVE_KEY) ?? "";
  } catch {
    return ""; // storage unavailable: start with the first account
  }
};

const writeActive = (id: string) => {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    /* storage unavailable: the choice just won't be remembered */
  }
};

interface AccountState {
  accounts: Account[];
  activeAccountId: string;
  setActiveAccount: (id: string) => void;
  addAccount: (account: Account) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  removeAccount: (id: string) => void;
}

/* The accounts themselves live in the database; src/lib/cloud.ts loads and saves them */
export const useAccountStore = create<AccountState>()((set) => ({
  accounts: [],
  activeAccountId: readActive(),
  setActiveAccount: (id) => {
    writeActive(id);
    set({ activeAccountId: id });
  },
  addAccount: (account) => set((s) => ({ accounts: [...s.accounts, account] })),
  updateAccount: (id, patch) =>
    set((s) => ({
      accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    })),
  removeAccount: (id) =>
    set((s) => {
      if (s.accounts.length <= 1) return s; // always keep one account
      const accounts = s.accounts.filter((a) => a.id !== id);
      const activeAccountId = s.activeAccountId === id ? accounts[0].id : s.activeAccountId;
      writeActive(activeAccountId);
      return { accounts, activeAccountId };
    }),
}));

/* Use this in any section to read the account that is currently selected */
export const useActiveAccount = () =>
  useAccountStore((s) => s.accounts.find((a) => a.id === s.activeAccountId) ?? s.accounts[0]);
