import { useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { useFormat } from "@/lib/format";
import { addMonths, fromISO, monthGrid, todayISO } from "@/lib/dates";
import { STAGE_COLOR, isOverdue, sortByDue } from "@/lib/planner";
import type { Idea } from "@/types";

export default function CalendarMonth({
  ideas,
  onOpen,
}: {
  ideas: Idea[];
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { locale } = useFormat();
  const today = todayISO();
  const [anchor, setAnchor] = useState(today);

  const days = monthGrid(anchor);
  const anchorMonth = fromISO(anchor).getMonth();
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    fromISO(anchor),
  );

  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    weekdayFormat.format(new Date(2024, 0, 1 + i)),
  );

  const unscheduled = sortByDue(ideas.filter((i) => !i.dueDate));

  const nav = "rounded-full bg-canvas p-2 hover:brightness-95";

  return (
    <>
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAnchor(addMonths(anchor, -1))}
            aria-label={t("calendar.prev")}
            className={nav}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchor(addMonths(anchor, 1))}
            aria-label={t("calendar.next")}
            className={nav}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchor(today)}
            className="rounded-full bg-canvas px-4 py-1.5 text-sm font-medium hover:brightness-95"
          >
            {t("calendar.today")}
          </button>
          <h3 className="ml-2 text-lg font-semibold capitalize">{title}</h3>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted capitalize">
              {weekdays.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {days.map((day) => {
                const due = sortByDue(ideas.filter((i) => i.dueDate === day));
                const outside = fromISO(day).getMonth() !== anchorMonth;
                return (
                  <div
                    key={day}
                    className={clsx(
                      "min-h-[104px] rounded-xl bg-canvas p-2",
                      outside && "opacity-50",
                      day === today && "ring-2 ring-primary/60",
                    )}
                  >
                    <p
                      className={clsx(
                        "mb-1 text-xs",
                        day === today ? "font-bold text-primary" : "text-muted",
                      )}
                    >
                      {fromISO(day).getDate()}
                    </p>
                    <div className="space-y-1">
                      {due.map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => onOpen(i.id)}
                          title={`${i.title} · ${t(`planner.stages.${i.stage}`)}`}
                          className={clsx(
                            "block w-full truncate rounded-md border-l-[3px] bg-surface px-1.5 py-1 text-left text-[11px] font-medium hover:brightness-95",
                            isOverdue(i, today) ? "text-danger" : "text-ink",
                          )}
                          style={{ borderLeftColor: STAGE_COLOR[i.stage] }}
                        >
                          {i.title || t("planner.untitled")}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      {unscheduled.length > 0 && (
        <Card className="mt-6">
          <h3 className="text-xl font-semibold">{t("calendar.unscheduled")}</h3>
          <p className="mb-3 text-sm text-muted">{t("calendar.unscheduledHint")}</p>
          <div className="flex flex-wrap gap-2">
            {unscheduled.map((i) => (
              <button
                key={i.id}
                type="button"
                onClick={() => onOpen(i.id)}
                className="flex max-w-full items-center gap-2 rounded-full bg-canvas px-3 py-1.5 text-sm hover:brightness-95"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: STAGE_COLOR[i.stage] }}
                />
                <span className="truncate">{i.title || t("planner.untitled")}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
