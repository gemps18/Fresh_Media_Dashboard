import { useEffect } from "react";
import clsx from "clsx";
import { Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import { refreshMobileTabs, useMobileTabs } from "@/store/useMobileTabsStore";
import { useUiStore } from "@/store/useUiStore";

export default function BottomTabBar() {
  const { t } = useTranslation();
  const activeSection = useUiStore((s) => s.activeSection);
  const setSection = useUiStore((s) => s.setSection);
  const setMobileOpen = useUiStore((s) => s.setMobileMenuOpen);

  const items = useMobileTabs();

  /* A choice made on the computer shows here when the dashboard is opened or returned to */
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden && window.innerWidth < 768) void refreshMobileTabs();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  const tab =
    "flex min-w-0 flex-1 flex-col items-center gap-0.5 px-0.5 py-2 text-center text-[11px] leading-tight font-medium";

  return (
    <nav
      aria-label={t("topbar.quickNav")}
      data-tour="mobile-tabs"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-canvas bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map((item) => {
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
            <Icon className="h-5 w-5 shrink-0" />
            {/* Long names take two lines */}
            <span className="line-clamp-2 max-w-full break-words hyphens-auto">
              {t(item.id === "trends" ? "nav.groups.trends" : item.labelKey)}
            </span>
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
