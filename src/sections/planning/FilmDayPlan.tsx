import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { StageBadge } from "@/components/ui/Badge";
import { useAccountIdeas, usePlannerStore } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import { addDays, todayISO } from "@/lib/dates";
import type { Idea } from "@/types";

export default function FilmDayPlan({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const ideas = useAccountIdeas();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const setSelected = useUiStore((s) => s.setSelectedIdea);

  const [day, setDay] = useState(idea.filmDate ?? todayISO());

  const planned = ideas.filter((i) => i.filmDate === day);
  const totalShots = planned.reduce((n, i) => n + i.shots.length, 0);

  const nav = "rounded-full bg-canvas p-2 text-ink hover:brightness-95";

  return (
    <Card>
      <h3 className="mb-4 text-xl font-semibold">{t("film.dayPlan")}</h3>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDay(addDays(day, -1))}
          aria-label={t("film.prevDay")}
          className={nav}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <input
          type="date"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
          aria-label={t("film.dayPlan")}
          className="h-10 rounded-full bg-canvas px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="button"
          onClick={() => setDay(addDays(day, 1))}
          aria-label={t("film.nextDay")}
          className={nav}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setDay(todayISO())}
          className="rounded-full bg-canvas px-4 py-2 text-sm font-medium hover:brightness-95"
        >
          {t("film.today")}
        </button>
        {planned.length > 0 && (
          <span className="ml-auto text-sm text-muted">
            {t("film.ideasCount", { count: planned.length })} ·{" "}
            {t("film.shotsCount", { count: totalShots })}
          </span>
        )}
      </div>

      {planned.length === 0 ? (
        <p className="text-sm text-muted">{t("film.noneThatDay")}</p>
      ) : (
        <ul className="space-y-2">
          {planned.map((i) => (
            <li
              key={i.id}
              className="flex flex-wrap items-center gap-3 rounded-xl bg-canvas px-4 py-3 text-sm"
            >
              <button
                type="button"
                onClick={() => setSelected(i.id)}
                className="min-w-[160px] flex-1 truncate text-left font-medium hover:text-primary"
              >
                {i.title || t("planner.untitled")}
              </button>
              <StageBadge stage={i.stage} />
              <span className="text-xs text-muted">
                {i.shots.filter((s) => s.done).length}/{i.shots.length}
              </span>
              <button
                type="button"
                onClick={() => updateIdea(i.id, { filmDate: undefined })}
                aria-label={t("film.removeFromDay")}
                title={t("film.removeFromDay")}
                className="text-muted hover:text-danger"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {idea.filmDate !== day && (
        <button
          type="button"
          onClick={() => updateIdea(idea.id, { filmDate: day })}
          className="mt-4 flex items-center gap-2 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary hover:brightness-95"
        >
          <Plus className="h-4 w-4" />
          {t("film.addToDay", { title: idea.title || t("planner.untitled") })}
        </button>
      )}
    </Card>
  );
}
