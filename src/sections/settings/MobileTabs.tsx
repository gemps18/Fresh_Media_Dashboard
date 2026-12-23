import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { defaultMobileTabs, navGroups, settingsItem } from "@/config/navigation";
import { saveMobileTabs, useMobileTabs, useMobileTabsStore } from "@/store/useMobileTabsStore";
import type { SectionId } from "@/types";

/* Chooses the four sections in the phone's bottom bar. "More" stays, as the way to all the others. */
export default function MobileTabs() {
  const { t } = useTranslation();
  const items = useMobileTabs();
  const status = useMobileTabsStore((s) => s.status);
  const ids = items.map((item) => item.id);
  const isDefault = ids.join() === defaultMobileTabs.join();

  /* Choosing a section that is already in the bar swaps the two places */
  const choose = (place: number, id: SectionId) =>
    saveMobileTabs(ids.map((old, i) => (i === place ? id : old === id ? ids[place] : old)));

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("mobileTabs.title")}</h3>
      <p className="mb-4 text-sm text-muted">{t("mobileTabs.hint")}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item, place) => {
          const Icon = item.icon;
          return (
            <div key={place}>
              <label
                htmlFor={`mobile-tab-${place}`}
                className="mb-1.5 block px-2 text-xs font-medium text-muted"
              >
                {t("mobileTabs.place", { place: place + 1 })}
              </label>
              <div className="relative">
                <Icon
                  className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-primary"
                  aria-hidden="true"
                />
                <select
                  id={`mobile-tab-${place}`}
                  value={item.id}
                  onChange={(e) => choose(place, e.target.value as SectionId)}
                  className="h-11 w-full cursor-pointer rounded-full bg-canvas pr-4 pl-11 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40"
                >
                  {navGroups.map((group) => (
                    <optgroup key={group.id} label={t(group.labelKey)}>
                      {group.items.map((option) => (
                        <option key={option.id} value={option.id}>
                          {t(option.labelKey)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <option value={settingsItem.id}>{t(settingsItem.labelKey)}</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex min-h-9 flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          onClick={() => saveMobileTabs(defaultMobileTabs)}
          disabled={isDefault}
          className="rounded-full bg-canvas px-4 py-2 font-medium hover:brightness-95 disabled:opacity-40"
        >
          {t("mobileTabs.reset")}
        </button>
        {status === "error" ? (
          <p role="alert" className="text-danger">
            {t("mobileTabs.error")}{" "}
            <button
              type="button"
              onClick={() => saveMobileTabs(ids)}
              className="font-medium underline"
            >
              {t("common.retry")}
            </button>
          </p>
        ) : (
          <p role="status" className="text-muted">
            {status === "saving" && t("sync.saving")}
            {status === "saved" && t("settings.saved")}
          </p>
        )}
      </div>
    </Card>
  );
}
