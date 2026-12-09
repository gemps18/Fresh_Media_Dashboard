import { RefreshCw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "./Card";
import { useUiStore } from "@/store/useUiStore";

export default function SectionError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const activeSection = useUiStore((s) => s.activeSection);
  const setSection = useUiStore((s) => s.setSection);

  return (
    <div role="alert">
      <Card className="py-12 text-center">
        <TriangleAlert className="text-danger mx-auto mb-4 h-10 w-10" aria-hidden="true" />
        <h2 className="text-xl font-semibold">{t("common.errorTitle")}</h2>
        <p className="text-muted mx-auto mt-2 max-w-md">{t("common.errorBody")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="bg-primary flex items-center gap-2 rounded-full px-6 py-2 text-sm font-medium text-white hover:brightness-110"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry")}
          </button>
          {activeSection !== "overview" && (
            <button
              type="button"
              onClick={() => setSection("overview")}
              className="bg-canvas rounded-full px-6 py-2 text-sm font-medium hover:brightness-95"
            >
              {t("common.backToOverview")}
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}