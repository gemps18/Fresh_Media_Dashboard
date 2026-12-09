import clsx from "clsx";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { PriorityBadge, StageBadge } from "@/components/ui/Badge";
import { useFormat } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import { PLATFORM_META } from "@/lib/platforms";
import { isOverdue, sortByDue } from "@/lib/planner";
import type { Idea } from "@/types";

export default function CalendarList({
  ideas,
  onOpen,
}: {
  ideas: Idea[];
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { date } = useFormat();
  const today = todayISO();
  const rows = sortByDue(ideas);

  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-canvas text-left text-xs text-muted">
              <th className="pb-3 font-medium">{t("calendar.colIdea")}</th>
              <th className="pb-3 font-medium">{t("calendar.colDue")}</th>
              <th className="pb-3 font-medium">{t("calendar.colStage")}</th>
              <th className="pb-3 font-medium">{t("calendar.colPriority")}</th>
              <th className="pb-3 font-medium">{t("calendar.colPlatforms")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((idea) => {
              const overdue = isOverdue(idea, today);
              return (
                <tr key={idea.id} className="border-b border-canvas/60 last:border-0 hover:bg-canvas/50">
                  <td className="max-w-[280px] py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => onOpen(idea.id)}
                      className="block max-w-full truncate text-left font-medium hover:text-primary"
                    >
                      {idea.title || t("planner.untitled")}
                    </button>
                  </td>
                  <td className="whitespace-nowrap py-3 pr-3">
                    {idea.dueDate ? (
                      <span className={clsx(overdue ? "font-medium text-danger" : "text-muted")}>
                        {date(idea.dueDate)}
                        {overdue && <span className="ml-2 text-xs">{t("calendar.overdue")}</span>}
                      </span>
                    ) : (
                      <span className="text-muted">{t("calendar.noDue")}</span>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <StageBadge stage={idea.stage} />
                  </td>
                  <td className="py-3 pr-3">
                    <PriorityBadge priority={idea.priority} />
                  </td>
                  <td className="py-3">
                    <span className="inline-flex items-center gap-1.5">
                      {idea.platforms.map((p) => (
                        <span
                          key={p}
                          title={PLATFORM_META[p].name}
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: PLATFORM_META[p].color }}
                        />
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}