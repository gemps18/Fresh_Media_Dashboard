import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import Shell from "@/components/layout/Shell";
import AuthGate from "@/components/auth/AuthGate";
import ErrorBoundary from "@/components/ErrorBoundary";
import SectionError from "@/components/ui/SectionError";
import { sections } from "@/sections";
import { useUiStore } from "@/store/useUiStore";

export default function App() {
  const { t, i18n } = useTranslation();
  const activeSection = useUiStore((s) => s.activeSection);
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage ?? "en";
    document.title = `${t(`nav.${activeSection}`)} · ${t("app.title")}`;
  }, [activeSection, i18n.resolvedLanguage, t]);

  const Section = sections[activeSection] ?? sections.overview;

  return (
    <AuthGate>
      <Shell>
        {/* key: moving to another page always starts with a fresh, un-crashed boundary */}
        <ErrorBoundary key={activeSection} fallback={(reset) => <SectionError onRetry={reset} />}>
          <Section />
        </ErrorBoundary>
      </Shell>
    </AuthGate>
  );
}
