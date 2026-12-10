import clsx from "clsx";
import { Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import { mobileTabs } from "@/config/navigation";
import { useUiStore } from "@/store/useUiStore";

export default function BottomTabBar() {
  const { t } = useTranslation();
  const activeSection = useUiStore((s) => s.activeSection);
  const setSection = useUiStore((s) => s.setSection);
  const setMobileOpen = useUiStore((s) => s.setMobileMenuOpen);

  const tab = "flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-medium";

  return (
    <nav
      aria-label={t("topbar.quickNav")}
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-canvas bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {mobileTabs.map((item) => {
        const active = activeSection === item.id;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            aria-current={active ? "page" : undefined}
            className={clsx(tab, active ? "text-primary" : "text-muted")}
          >
            <Icon className="h-5 w-5" />
            <span className="max-w-full truncate">{t(item.labelKey)}</span>
          </button>
        );
      })}
      <button type="button" onClick={() => setMobileOpen(true)} className={clsx(tab, "text-muted")}>
        <Menu className="h-5 w-5" />
        <span>{t("topbar.more")}</span>
      </button>
    </nav>
  );
}
