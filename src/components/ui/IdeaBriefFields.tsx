import { useId, useState } from "react";
import clsx from "clsx";
import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import FormatOptions from "./FormatOptions";
import { usePlannerStore } from "@/store/usePlannerStore";
import { normalizeUrl } from "@/lib/planner";
import type { Idea } from "@/types";

const field =
  "w-full rounded-xl bg-canvas px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";
const label = "mb-1.5 block text-xs font-medium text-muted";

/* Format, sound, reference link and reason: shown in the ideas bank and in the planner's panel */
export default function IdeaBriefFields({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const id = useId();
  const [url, setUrl] = useState(idea.referenceUrl ?? "");
  const [urlError, setUrlError] = useState(false);

  /* The link is saved when it is complete, not on every key */
  const saveUrl = () => {
    const link = normalizeUrl(url);
    if (url.trim() && !link) {
      setUrlError(true);
      return;
    }
    setUrl(link ?? "");
    if (link !== idea.referenceUrl) updateIdea(idea.id, { referenceUrl: link });
  };

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-format`} className={label}>
            {t("bank.format")}
          </label>
          <input
            id={`${id}-format`}
            list={`${id}-formats`}
            value={idea.format}
            onChange={(e) => updateIdea(idea.id, { format: e.target.value })}
            placeholder={t("bank.formatPlaceholder")}
            className={field}
          />
          <FormatOptions id={`${id}-formats`} />
        </div>
        <div>
          <label htmlFor={`${id}-sound`} className={label}>
            {t("bank.sound")}
          </label>
          <input
            id={`${id}-sound`}
            value={idea.sound}
            onChange={(e) => updateIdea(idea.id, { sound: e.target.value })}
            placeholder={t("bank.soundPlaceholder")}
            className={field}
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-reference`} className={label}>
          {t("bank.reference")}
        </label>
        <div className="flex items-center gap-2">
          <input
            id={`${id}-reference`}
            inputMode="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setUrlError(false);
            }}
            onBlur={saveUrl}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") saveUrl(); // Escape closes the panel
            }}
            aria-invalid={urlError}
            placeholder={t("bank.referencePlaceholder")}
            className={field}
          />
          {idea.referenceUrl && (
            <a
              href={idea.referenceUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={t("bank.openReference", { title: idea.title || t("planner.untitled") })}
              className="shrink-0 rounded-full p-2 text-muted hover:text-primary"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
        {urlError && (
          <p role="alert" className="mt-1.5 text-sm text-danger">
            {t("research.invalidUrl")}
          </p>
        )}
      </div>
      <div>
        <label htmlFor={`${id}-why`} className={label}>
          {t("bank.why")}
        </label>
        <textarea
          id={`${id}-why`}
          rows={3}
          value={idea.why}
          onChange={(e) => updateIdea(idea.id, { why: e.target.value })}
          placeholder={t("bank.whyPlaceholder")}
          className={clsx(field, "resize-y")}
        />
      </div>
    </>
  );
}
