import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import { useAccountStore } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms } from "@/lib/stats";

export default function AccountList() {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const activeId = useAccountStore((s) => s.activeAccountId);
  const setActive = useAccountStore((s) => s.setActiveAccount);
  const removeAccount = useAccountStore((s) => s.removeAccount);
  const removeAccountData = usePlannerStore((s) => s.removeAccountData);
  const [confirming, setConfirming] = useState<string | null>(null);

  const onlyOne = accounts.length <= 1;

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
                    onClick={() => setConfirming(a.id)}
                    disabled={onlyOne}
                    title={onlyOne ? t("settings.lastAccount") : t("settings.remove")}
                    aria-label={`${t("settings.remove")} ${a.name}`}
                    className="rounded-full p-2 text-danger hover:bg-surface disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {confirming === a.id && (
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-surface pt-4 text-sm">
                  <p className="min-w-[200px] flex-1">{t("settings.removeConfirm", { name: a.name })}</p>
                  <button
                    type="button"
                    onClick={() => {
                      removeAccountData(a.id);
                      removeAccount(a.id);
                      setConfirming(null);
                    }}
                    className="rounded-full bg-danger px-4 py-1.5 font-medium text-white"
                  >
                    {t("settings.removeYes")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    className="rounded-full bg-surface px-4 py-1.5 font-medium"
                  >
                    {t("settings.cancel")}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}