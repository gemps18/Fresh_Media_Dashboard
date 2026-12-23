import clsx from "clsx";
import { ChevronsUpDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAccountStore } from "@/store/useAccountStore";

export default function AccountSwitcher({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const activeId = useAccountStore((s) => s.activeAccountId);
  const setActive = useAccountStore((s) => s.setActiveAccount);
  const active = accounts.find((a) => a.id === activeId) ?? accounts[0];

  return (
    <div data-tour="clients" className="px-2 pb-2">
      <label className="relative block rounded-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary">
        <span className="sr-only">{t("account.switch")}</span>
        <div
          className={clsx(
            "flex items-center gap-3 rounded-full bg-canvas p-1.5 pr-3",
            collapsed && "md:justify-center md:pr-1.5",
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">
            {active.name.charAt(0)}
          </span>
          <span
            className={clsx(
              "min-w-0 flex-1 truncate text-sm font-medium",
              collapsed && "md:hidden",
            )}
          >
            {active.name}
          </span>
          <ChevronsUpDown
            className={clsx("h-4 w-4 shrink-0 text-muted", collapsed && "md:hidden")}
          />
        </div>
        {/* Invisible native select on top: accessible, and works on phones */}
        <select
          value={active.id}
          onChange={(e) => setActive(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 outline-none"
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id} className="bg-surface text-ink">
              {a.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
