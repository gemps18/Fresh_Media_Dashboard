import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAccountStore } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useEventStore } from "@/store/useEventStore";
import { useTaskStore } from "@/store/useTaskStore";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms } from "@/lib/stats";

export default function AccountList() {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const activeId = useAccountStore((s) => s.activeAccountId);
  const setActive = useAccountStore((s) => s.setActiveAccount);
  const removeAccount = useAccountStore((s) => s.removeAccount);
  const removeAccountData = usePlannerStore((s) => s.removeAccountData);
  const removeAccountTasks = useTaskStore((s) => s.removeAccountTasks);
  const removeAccountEvents = useEventStore((s) => s.removeAccountEvents);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const onlyOne = accounts.length <= 1;
  const confirming = accounts.find((a) => a.id === confirmingId);

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("settings.accounts")}</h3>
      <p className="mb-4 text-sm text-muted">{t("settings.accountsHint")}</p>

      <ul className="space-y-3">
        {accounts.map((a) => {
          const platforms = activePlatforms(a);
          return (
            <li key={a.id} className="rounded-xl bg-canvas p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">
                  {a.name.charAt(0)}
                </span>
                <div className="min-w-[160px] flex-1">
                  <p className="truncate font-medium">{a.name}</p>
                  <p className="truncate text-xs text-muted">{a.niche || "–"}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {platforms.length === 0 ? (
                    <span className="text-xs text-muted">{t("settings.noPlatforms")}</span>
                  ) : (
                    platforms.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: PLATFORM_META[p].color }}
                        />
                        @{a.handles[p]}
                      </span>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {a.id === activeId ? (
                    <Badge className="bg-success-soft text-success">{t("settings.active")}</Badge>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActive(a.id)}
                      className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary hover:brightness-95"
                    >
                      {t("settings.switchTo")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmingId(a.id)}
                    disabled={onlyOne}
                    title={onlyOne ? t("settings.lastAccount") : t("settings.remove")}
                    aria-label={`${t("settings.remove")} ${a.name}`}
                    className="rounded-full p-2 text-danger hover:bg-surface disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={confirming !== undefined}
        title={t("settings.removeTitle", { name: confirming?.name ?? "" })}
        message={t("settings.removeBody")}
        confirmLabel={t("settings.removeYes")}
        onConfirm={() => {
          if (confirming) {
            removeAccountData(confirming.id);
            removeAccountTasks(confirming.id);
            removeAccountEvents(confirming.id);
            removeAccount(confirming.id);
          }
          setConfirmingId(null);
        }}
        onCancel={() => setConfirmingId(null)}
      />
    </Card>
  );
}
