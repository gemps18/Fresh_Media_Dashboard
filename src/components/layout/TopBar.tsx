import { useState, type FormEvent } from "react";
import { LogOut, Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";
import HelpButton from "@/components/help/HelpButton";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useUiStore } from "@/store/useUiStore";
import SyncStatus from "./SyncStatus";

export default function TopBar() {
  const { t } = useTranslation();
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setMobileOpen = useUiStore((s) => s.setMobileMenuOpen);
  const setSection = useUiStore((s) => s.setSection);
  const setPostsQuery = useUiStore((s) => s.setPostsQuery);
  const session = useAuthStore((s) => s.session);
  const [text, setText] = useState("");

  const onMenu = () => {
    if (window.innerWidth < 768) setMobileOpen(true);
    else toggleSidebar();
  };

  /* Searching from here opens Posts with the search already filled in */
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPostsQuery(text.trim());
    setSection("posts");
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 bg-surface px-4 sm:gap-4">
      <button
        type="button"
        onClick={onMenu}
        aria-label={t("topbar.menu")}
        className="rounded-full p-1.5 hover:bg-canvas"
      >
        <Menu className="h-6 w-6" />
      </button>

      <form role="search" onSubmit={onSearch} className="mr-auto hidden w-full max-w-sm sm:block">
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("topbar.search")}
          aria-label={t("topbar.search")}
          className="h-9 w-full rounded-full bg-canvas px-4 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
        />
      </form>
      <div className="mr-auto sm:hidden" />

      <SyncStatus />
      {session && <NotificationBell userId={session.user.id} />}
      <HelpButton />
      <LanguageSwitcher />
      <ThemeToggle />
      {session && (
        <button
          type="button"
          onClick={() => {
            void supabase?.auth.signOut();
          }}
          aria-label={t("auth.signOut")}
          title={t("auth.signedInAs", { email: session.user.email ?? "" })}
          className="rounded-full p-1.5 hover:bg-canvas"
        >
          <LogOut className="h-5 w-5" />
        </button>
      )}
      <img
        src="/assets/profile-1.jpg"
        alt=""
        className="h-9 w-9 rounded-full bg-canvas object-cover max-sm:hidden"
      />
    </header>
  );
}
