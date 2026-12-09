import { Inbox } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "./Card";
import { useUiStore } from "@/store/useUiStore";

/* Shown when an account has no stats yet. The button opens the Import stats card in Settings. */
export default function EmptyStats({ message }: { message: string }) {
  const { t } = useTranslation();
  const setSection = useUiStore((s) => s.setSection);

  const goToImport = () => {
    setSection("settings");
    window.setTimeout(() => {
      document.getElementById("import-stats")?.scrollIntoView({ block: "start" });
    }, 80);
  };

  return (
    <Card className="py-12 text-center">
      <Inbox className="text-muted mx-auto mb-4 h-10 w-10" aria-hidden="true" />
      <p className="text-muted mx-auto max-w-md">{message}</p>
      <button
        type="button"
        onClick={goToImport}
        className="bg-primary mt-6 rounded-full px-6 py-2 text-sm font-medium text-white hover:brightness-110"
      >
        {t("settings.import.title")}
      </button>
    </Card>
  );
}