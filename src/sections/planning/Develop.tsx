import type { ReactNode } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import IdeaPicker from "@/components/ui/IdeaPicker";
import { StageBadge } from "@/components/ui/Badge";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { Idea } from "@/types";

const field =
  "w-full resize-y rounded-xl bg-canvas px-4 py-3 text-sm leading-relaxed text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";

const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/* About 150 spoken words a minute */
const spokenTime = (words: number) => {
  const seconds = Math.round(words / 2.5);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

function Part({
  label,
  hint,
  value,
  onChange,
  rows,
  extra,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  rows: number;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <label className="text-sm font-medium">
          {label} <span className="font-normal text-muted">· {hint}</span>
        </label>
        <span className="text-xs text-muted">
          {t("develop.words", { count: countWords(value) })}
        </span>
      </div>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("develop.partPlaceholder")}
        className={field}
      />
      {extra}
    </div>
  );
}

function DevelopBoard({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const updateIdea = usePlannerStore((s) => s.updateIdea);

  const patch = (p: Partial<Idea>) => updateIdea(idea.id, p);
  const setScript = (part: keyof Idea["script"], value: string) =>
    patch({ script: { ...idea.script, [part]: value } });

  const hookIdeas = idea.research
    .filter((r) => r.kind === "hook" && r.text !== idea.hook)
    .map((r) => r);

  const totalWords =
    countWords(idea.script.hook) + countWords(idea.script.main) + countWords(idea.script.cta);

  const nextStage =
    idea.stage === "idea"
      ? { stage: "scripting" as const, label: t("develop.startScripting") }
      : idea.stage === "scripting"
        ? { stage: "needToFilm" as const, label: t("develop.readyToFilm") }
        : null;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <h3 className="text-xl font-semibold">{t("develop.hookTitle")}</h3>
          <p className="mb-3 text-sm text-muted">{t("develop.hookHint")}</p>
          <textarea
            rows={2}
            value={idea.hook}
            onChange={(e) => patch({ hook: e.target.value })}
            placeholder={t("develop.hookPlaceholder")}
            aria-label={t("develop.hookTitle")}
            className={field}
          />
          {hookIdeas.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-muted">{t("develop.suggestions")}</p>
              <div className="flex flex-wrap gap-2">
                {hookIdeas.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => patch({ hook: h.text })}
                    className="max-w-full truncate rounded-full bg-canvas px-3 py-1.5 text-xs hover:brightness-95"
                  >
                    {h.text}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card>
          <h3 className="mb-4 text-xl font-semibold">{t("develop.scriptTitle")}</h3>
          <div className="space-y-5">
            <Part
              label={t("develop.partHook")}
              hint={t("develop.partHookHint")}
              value={idea.script.hook}
              onChange={(v) => setScript("hook", v)}
              rows={2}
              extra={
                idea.hook && idea.script.hook !== idea.hook ? (
                  <button
                    type="button"
                    onClick={() => setScript("hook", idea.hook)}
                    className="mt-2 text-xs font-medium text-primary hover:underline"
                  >
                    {t("develop.useMyHook")}
                  </button>
                ) : null
              }
            />
            <Part
              label={t("develop.partMain")}
              hint={t("develop.partMainHint")}
              value={idea.script.main}
              onChange={(v) => setScript("main", v)}
              rows={8}
            />
            <Part
              label={t("develop.partCta")}
              hint={t("develop.partCtaHint")}
              value={idea.script.cta}
              onChange={(v) => setScript("cta", v)}
              rows={2}
            />
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <h3 className="mb-4 text-xl font-semibold">{t("develop.summary")}</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t("develop.stageNow")}</dt>
              <dd>
                <StageBadge stage={idea.stage} />
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t("develop.scriptTitle")}</dt>
              <dd className="font-medium">{t("develop.words", { count: totalWords })}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t("develop.spoken")}</dt>
              <dd className="font-medium">{spokenTime(totalWords)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted">{t("develop.spokenHint")}</p>
          {nextStage && (
            <button
              type="button"
              onClick={() => patch({ stage: nextStage.stage })}
              className="mt-4 w-full rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:brightness-110"
            >
              {nextStage.label}
            </button>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-xl font-semibold">{t("develop.captionTitle")}</h3>
            <span className={clsx("text-xs text-muted")}>
              {t("develop.chars", { count: idea.caption.length })}
            </span>
          </div>
          <textarea
            rows={8}
            value={idea.caption}
            onChange={(e) => patch({ caption: e.target.value })}
            placeholder={t("develop.captionPlaceholder")}
            aria-label={t("develop.captionTitle")}
            className={field}
          />
        </Card>
      </div>
    </div>
  );
}

export default function Develop() {
  const { t } = useTranslation();
  return (
    <IdeaPicker title={t("nav.develop")}>
      {(idea) => <DevelopBoard key={idea.id} idea={idea} />}
    </IdeaPicker>
  );
}
