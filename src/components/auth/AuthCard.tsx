import type { ReactNode } from "react";
import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import ThemeToggle from "@/components/layout/ThemeToggle";

/* The centered card shared by the screens people see before the dashboard opens */
export default function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3 text-primary">
          <Zap className="h-8 w-8" />
          <span className="text-2xl font-bold">{t("app.name")}</span>
        </div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mb-6 text-sm text-muted">{subtitle}</p>
        {children}
      </Card>
    </div>
  );
}
