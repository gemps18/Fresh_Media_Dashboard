import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PriorityBadge } from "@/components/ui/Badge";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useFormat } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import { PLATFORM_META } from "@/lib/platforms";
import { STAGES, STAGE_COLOR, isOverdue, sortByDue } from "@/lib/planner";
import type { Idea, Stage } from "@/types";

export default function CalendarBoard({
  ideas,
  columns,
  onOpen,
}: {
  ideas: Idea[];
  columns: Stage[];
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { date } = useFormat();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const today = todayISO();

  const move = (idea: Idea, dir: -1 | 1) => {
    const next = STAGES[STAGES.indexOf(idea.stage) + dir];
    if (next) updateIdea(idea.id, { stage: next });
  };

  const arrow =
    "rounded-full p-1.5 text-muted hover:bg-canvas hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="flex gap-4 overflow-x-auto pb-2">
      {columns.map((stage) => {
        const items = sortByDue(ideas.filter((i) => i.stage === stage));
        return (
          <section key={stage} className="w-64 shrink-0 rounded-[20px] bg-surface p-3">
            <div className="mb-3 flex items-center gap-2 px-1">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: STAGE_COLOR[stage] }}
              />
              <h3 className="text-sm font-semibold">{t(`planner.stages.${stage}`)}</h3>
              <span className="ml-auto rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">
                {items.length}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="px-1 py-3 text-xs text-muted">{t("calendar.boardEmpty")}</p>
            ) : (
              <ul className="space-y-2">
                {items.map((idea) => (
                  <li key={idea.id} className="rounded-xl bg-canvas p-3">
                    <button
                      type="button"
                      onClick={() => onOpen(idea.id)}
                      className="mb-2 block w-full text-left text-sm leading-snug font-medium hover:text-primary"
                    >
                      {idea.title || t("planner.untitled")}
                    </button>

                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={idea.priority} />
                      {idea.dueDate ? (
                        <span
                          className={clsx(
                            "inline-flex items-center gap-1 text-xs",
                            isOverdue(idea, today) ? "font-medium text-danger" : "text-muted",
                          )}
                        >
                          <CalendarDays className="h-3.5 w-3.5" />
                          {date(idea.dueDate)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted">{t("calendar.noDue")}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        {idea.platforms.map((p) => (
                          <span
                            key={p}
                            title={PLATFORM_META[p].name}
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: PLATFORM_META[p].color }}
                          />
                        ))}
                      </span>
                      <span className="flex items-center">
                        <button
                          type="button"
                          onClick={() => move(idea, -1)}
                          disabled={stage === STAGES[0]}
                          aria-label={t("calendar.moveBack")}
                          title={t("calendar.moveBack")}
                          className={arrow}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(idea, 1)}
                          disabled={stage === STAGES[STAGES.length - 1]}
                          aria-label={t("calendar.moveForward")}
                          title={t("calendar.moveForward")}
                          className={arrow}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
