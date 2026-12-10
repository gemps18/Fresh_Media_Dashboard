import { useTranslation } from "react-i18next";
import { PLATFORM_META } from "@/lib/platforms";
import { PLATFORMS } from "@/lib/stats";
import { cleanHandle, type Draft } from "./accountDraft";

const base =
  "h-10 w-full rounded-full bg-canvas text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";
const input = `${base} px-4`;

export default function AccountFields({
  draft,
  onChange,
  idPrefix,
}: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  idPrefix: string;
}) {
  const { t } = useTranslation();
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    onChange({ ...draft, [key]: value });

  const label = "mb-1.5 block text-xs font-medium text-muted";

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-name`} className={label}>
            {t("settings.fieldName")}
          </label>
          <input
            id={`${idPrefix}-name`}
            value={draft.name}
            maxLength={60}
            onChange={(e) => set("name", e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-niche`} className={label}>
            {t("settings.fieldNiche")}
          </label>
          <input
            id={`${idPrefix}-niche`}
            value={draft.niche}
            maxLength={80}
            onChange={(e) => set("niche", e.target.value)}
            className={input}
          />
        </div>
      </div>

      <div>
        <p className={label}>{t("settings.fieldHandles")}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {PLATFORMS.map((p) => (
            <label key={p} className="block">
              <span className="mb-1.5 flex items-center gap-2 text-xs text-muted">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PLATFORM_META[p].color }}
                />
                {PLATFORM_META[p].name}
              </span>
              <span className="relative block">
                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm text-muted">
                  @
                </span>
                <input
                  value={draft.handles[p]}
                  onChange={(e) =>
                    set("handles", { ...draft.handles, [p]: cleanHandle(e.target.value) })
                  }
                  placeholder={t("settings.handlePlaceholder")}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className={`${base} pr-4 pl-8`}
                />
              </span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{t("settings.handlesHint")}</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-goal`} className={label}>
            {t("settings.fieldGoal")}
          </label>
          <input
            id={`${idPrefix}-goal`}
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            value={draft.goal}
            onChange={(e) => set("goal", e.target.value)}
            className={input}
          />
          <p className="mt-2 text-xs text-muted">{t("settings.goalHint")}</p>
        </div>
        <div>
          <label htmlFor={`${idPrefix}-notion`} className={label}>
            {t("settings.fieldNotion")}
          </label>
          <input
            id={`${idPrefix}-notion`}
            value={draft.notion}
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(e) => set("notion", e.target.value)}
            placeholder={t("settings.notionPlaceholder")}
            className={input}
          />
        </div>
      </div>
    </div>
  );
}
