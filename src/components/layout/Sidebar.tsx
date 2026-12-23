import clsx from "clsx";
import { ChevronDown, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import AccountSwitcher from "./AccountSwitcher";
import { navGroups, settingsItem, type NavGroup, type NavItem } from "@/config/navigation";
import { useUiStore } from "@/store/useUiStore";

function NavButton({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { t } = useTranslation();
  const active = useUiStore((s) => s.activeSection === item.id);
  const setSection = useUiStore((s) => s.setSection);
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={() => setSection(item.id)}
      title={t(item.labelKey)}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-left text-[15px] whitespace-nowrap transition-colors",
        active ? "bg-canvas font-medium text-success" : "text-ink hover:bg-canvas/60",
        collapsed && "md:justify-center md:px-0",
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className={clsx(collapsed && "md:hidden")}>{t(item.labelKey)}</span>
    </button>
  );
}

function NavSection({ group, collapsed }: { group: NavGroup; collapsed: boolean }) {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.openNavGroups.includes(group.id));
  const toggle = useUiStore((s) => s.toggleNavGroup);
  const holdsActive = useUiStore((s) => group.items.some((item) => item.id === s.activeSection));
  const listId = `nav-group-${group.id}`;

  return (
    <div data-tour={`group-${group.id}`}>
      <button
        type="button"
        onClick={() => toggle(group.id)}
        aria-expanded={open}
        aria-controls={listId}
        className={clsx(
          "mt-2 flex min-h-10 w-full items-center gap-2 rounded-full px-3.5 py-1 text-left text-xs font-semibold tracking-wide uppercase transition-colors hover:bg-canvas/60",
          !open && holdsActive ? "text-success" : "text-muted",
          collapsed && "md:hidden",
        )}
      >
        <span className="flex-1">{t(group.labelKey)}</span>
        <ChevronDown
          className={clsx("h-4 w-4 shrink-0 transition-transform", !open && "-rotate-90")}
        />
      </button>
      {collapsed && <div className="mx-3 my-2 hidden border-t border-canvas md:block" />}
      {/* The icon-only sidebar has no headings to open, so it always shows every page */}
      <div id={listId} className={clsx("space-y-1", !open && "hidden", collapsed && "md:block")}>
        {group.items.map((item) => (
          <NavButton key={item.id} item={item} collapsed={collapsed} />
        ))}
      </div>
    </div>
  );
}

export default function Sidebar() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const mobileOpen = useUiStore((s) => s.mobileMenuOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileMenuOpen);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-40 flex w-[230px] flex-col overflow-hidden bg-surface transition-all duration-300",
          mobileOpen ? "translate-x-0" : "-translate-x-full max-md:invisible",
          "md:translate-x-0",
          collapsed && "md:w-[60px]",
        )}
      >
        {/* Logo */}
        <div className="flex h-14 shrink-0 items-center gap-3 px-3.5 text-primary">
          <Zap className="h-7 w-7 shrink-0" />
          <span className={clsx("text-xl font-bold whitespace-nowrap", collapsed && "md:hidden")}>
            {t("app.name")}
          </span>
        </div>

        <AccountSwitcher collapsed={collapsed} />

        {/* The groups from config/navigation.ts, with Settings pinned below */}
        <nav className="flex-1 overflow-y-auto px-2 pb-2">
          {navGroups.map((group) => (
            <NavSection key={group.id} group={group} collapsed={collapsed} />
          ))}
        </nav>

        <div data-tour="settings" className="shrink-0 px-2 pb-4">
          <NavButton item={settingsItem} collapsed={collapsed} />
        </div>
      </aside>
    </>
  );
}
