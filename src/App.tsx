import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import Shell from "@/components/layout/Shell";
import AuthGate from "@/components/auth/AuthGate";
import ErrorBoundary from "@/components/ErrorBoundary";
import SectionError from "@/components/ui/SectionError";
import { knownSection, loadSection } from "@/sections";
import SectionPage from "@/sections/SectionPage";
import { useAuthStore } from "@/store/useAuthStore";
import { useUiStore } from "@/store/useUiStore";

export default function App() {
  const { t, i18n } = useTranslation();
  const activeSection = useUiStore((s) => knownSection(s.activeSection));
  const signedIn = useAuthStore((s) => s.session !== null);
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage ?? "en";
    document.title = `${t(`nav.${activeSection}`)} · ${t("app.title")}`;
  }, [activeSection, i18n.resolvedLanguage, t]);

  /* Start on the page while the workspace is still loading. If it fails, SectionPage says so. */
  useEffect(() => {
    if (signedIn) loadSection(activeSection).catch(() => undefined);
  }, [activeSection, signedIn]);

  return (
    <AuthGate>
      <Shell>
        {/* key: moving to another page always starts with a fresh, un-crashed boundary */}
        <ErrorBoundary key={activeSection} fallback={(reset) => <SectionError onRetry={reset} />}>
          <SectionPage key={activeSection} id={activeSection} />
        </ErrorBoundary>
      </Shell>
    </AuthGate>
  );
}
