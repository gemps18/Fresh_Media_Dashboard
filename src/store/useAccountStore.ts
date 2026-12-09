import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Account } from "@/types";
import { sampleAccounts } from "@/data/accounts";

interface AccountState {
  accounts: Account[];
  activeAccountId: string;
  setActiveAccount: (id: string) => void;
  addAccount: (account: Account) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  removeAccount: (id: string) => void;
}

export const useAccountStore = create<AccountState>()(
  persist(
    (set) => ({
      accounts: sampleAccounts,
      activeAccountId: sampleAccounts[0].id,
      setActiveAccount: (id) => set({ activeAccountId: id }),
      addAccount: (account) =>
        set((s) => ({ accounts: [...s.accounts, account] })),
      updateAccount: (id, patch) =>
        set((s) => ({
          accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),
      removeAccount: (id) =>
        set((s) => {
          if (s.accounts.length <= 1) return s; // always keep one account
          const accounts = s.accounts.filter((a) => a.id !== id);
          return {
            accounts,
            activeAccountId:
              s.activeAccountId === id ? accounts[0].id : s.activeAccountId,
          };
        }),
    }),
    { name: "fmd-accounts", version: 3 },
  ),
);

/* Use this in any section to read the account that is currently selected */
export const useActiveAccount = () =>
  useAccountStore(
    (s) => s.accounts.find((a) => a.id === s.activeAccountId) ?? s.accounts[0],
  );