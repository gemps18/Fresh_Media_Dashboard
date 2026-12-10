import { useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Send, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { useAccountIdeas } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import { useFormat } from "@/lib/format";
import { addDays, addMonths, fromISO, monthGrid, startOfWeek, todayISO } from "@/lib/dates";

type Mode = "week" | "month";

export default function FilmSchedule() {
  const { t } = useTranslation();
  const { locale, date } = useFormat();
  const ideas = useAccountIdeas();
  const setSelected = useUiStore((s) => s.setSelectedIdea);

  const [mode, setMode] = useState<Mode>("week");
  const [anchor, setAnchor] = useState(todayISO());
  const today = todayISO();

  const days =
    mode === "week"
      ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))
      : monthGrid(anchor);
  const anchorMonth = fromISO(anchor).getMonth();

  const step = (dir: -1 | 1) =>
    setAnchor(mode === "week" ? addDays(anchor, 7 * dir) : addMonths(anchor, dir));

  const title =
    mode === "month"
      ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(fromISO(anchor))
      : `${date(days[0], { day: "numeric", month: "short" })} – ${date(days[6], {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`;

  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    weekdayFormat.format(new Date(2024, 0, 1 + i)),
  );

  const pill = (active: boolean) =>
    clsx(
      "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
      active ? "bg-primary text-white" : "bg-canvas text-ink hover:brightness-95",
    );

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h3 className="mr-auto text-xl font-semibold">{t("film.schedule")}</h3>
        <div className="flex gap-2">
          {(["week", "month"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={pill(mode === m)}
            >
              {t(`film.${m}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label={t("film.prevPeriod")}
          className="rounded-full bg-canvas p-2 hover:brightness-95"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label={t("film.nextPeriod")}
          className="rounded-full bg-canvas p-2 hover:brightness-95"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button type="button" onClick={() => setAnchor(today)} className={pill(false)}>
          {t("film.today")}
        </button>
        <span className="ml-2 font-medium capitalize">{title}</span>
        <span className="ml-auto flex items-center gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5 text-primary" /> {t("film.legendFilming")}
          </span>
          <span className="flex items-center gap-1.5">
            <Send className="h-3.5 w-3.5 text-success" /> {t("film.legendPosting")}
          </span>
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted capitalize">
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => {
              const film = ideas.filter((i) => i.filmDate === day);
              const post = ideas.filter((i) => i.postDate === day);
              const outside = mode === "month" && fromISO(day).getMonth() !== anchorMonth;
              return (
                <div
                  key={day}
                  className={clsx(
                    "rounded-xl bg-canvas p-2",
                    mode === "week" ? "min-h-[140px]" : "min-h-[96px]",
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
                    {film.map((i) => (
                      <button
                        key={`${i.id}-film`}
                        type="button"
                        onClick={() => setSelected(i.id)}
                        title={i.title}
                        className="flex w-full items-center gap-1 rounded-md bg-primary-soft px-1.5 py-1 text-left text-[11px] font-medium text-primary hover:brightness-95"
                      >
                        <Video className="h-3 w-3 shrink-0" />
                        <span className="truncate">{i.title || t("planner.untitled")}</span>
                      </button>
                    ))}
                    {post.map((i) => (
                      <button
                        key={`${i.id}-post`}
                        type="button"
                        onClick={() => setSelected(i.id)}
                        title={i.title}
                        className="flex w-full items-center gap-1 rounded-md bg-success-soft px-1.5 py-1 text-left text-[11px] font-medium text-success hover:brightness-95"
                      >
                        <Send className="h-3 w-3 shrink-0" />
                        <span className="truncate">{i.title || t("planner.untitled")}</span>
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
  );
}
