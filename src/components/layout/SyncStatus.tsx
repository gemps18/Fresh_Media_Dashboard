import clsx from "clsx";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSyncStore } from "@/store/useSyncStore";

export default function SyncStatus() {
  const { t } = useTranslation();
  const status = useSyncStore((s) => s.status);
  const message = useSyncStore((s) => s.message);
  const Icon = status === "saving" ? RefreshCw : status === "error" ? CloudOff : Cloud;

  return (
    <span
      role="status"
      data-tour="saving"
      title={status === "error" ? message : undefined}
      className={clsx(
        "flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium",
        status === "error" ? "text-danger" : "text-muted",
      )}
    >
      <Icon className={clsx("h-4 w-4", status === "saving" && "animate-spin")} aria-hidden="true" />
      <span className="max-sm:sr-only">{t(`sync.${status}`)}</span>
    </span>
  );
}
