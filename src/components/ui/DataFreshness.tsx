import { useEffect, useState } from "react";
import clsx from "clsx";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/lib/format";
import { accountRefreshState, refreshAccount, refreshJobsIfStale } from "@/lib/refresh";
import { useActiveAccount } from "@/store/useAccountStore";
import { useRefreshStore } from "@/store/useRefreshStore";

const TICK_MS = 60_000;

/* "Data as of …" pill, when the last refresh was saved, and the Refresh button */
export default function DataFreshness() {
  const { t } = useTranslation();
  const { date, ago, dateTime } = useFormat();
  const account = useActiveAccount();
  const jobs = useRefreshStore((s) => s.jobs);
  const starting = useRefreshStore((s) => Boolean(s.starting[account.id]));
  const notice = useRefreshStore((s) => s.notices[account.id]);
  const [now, setNow] = useState(() => Date.now());

  /* Read the job list on open, then once a minute (which also keeps "N hours ago" current) */
  useEffect(() => {
    void refreshJobsIfStale();
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void refreshJobsIfStale();
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const { running, lastSaved, lastFailed } = accountRefreshState(jobs, account.id);
  const canRefresh = Boolean(account.handles.ig?.trim() || account.handles.tt?.trim());
  const busy = running || starting;

  let message: string | null = null;
  let isError = false;
  if (busy) message = t("refresh.running");
  else if (notice?.kind === "error") {
    message = t("refresh.startError", { reason: notice.text });
    isError = true;
  } else if (notice?.kind === "cooldown") message = t("refresh.cooldown");
  else if (notice?.kind === "noHandle") message = t("refresh.noHandle");
  else if (lastFailed) {
    message = t("refresh.lastFailed", { reason: lastFailed.error ?? "" });
    isError = true;
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span
          className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white"
          title={lastSaved ? t("refresh.savedAt", { time: dateTime(lastSaved) }) : undefined}
        >
          {t("overview.dataAsOf", { date: date(account.dataAsOf) })}
          {lastSaved && (
            <span className="font-normal opacity-90">
              {" · "}
              {t("refresh.updated", { when: ago(lastSaved, now) })}
            </span>
          )}
        </span>
        {canRefresh && (
          <button
            type="button"
            onClick={() => void refreshAccount(account.id)}
            disabled={busy}
            className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-sm font-medium hover:brightness-95 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw className={clsx("h-4 w-4", busy && "animate-spin")} aria-hidden="true" />
            {busy ? t("refresh.buttonBusy") : t("refresh.button")}
          </button>
        )}
      </div>
      {message && (
        <p
          role="status"
          className={clsx("max-w-sm text-right text-xs", isError ? "text-danger" : "text-muted")}
        >
          {message}
        </p>
      )}
    </div>
  );
}
