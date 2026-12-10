import clsx from "clsx";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import DataTable from "@/components/ui/DataTable";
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

  return (
    <Card>
      <DataTable
        caption={t("nav.calendar")}
        rows={sortByDue(ideas)}
        rowKey={(i) => i.id}
        minWidth={640}
        columns={[
          {
            key: "idea",
            header: t("calendar.colIdea"),
            className: "max-w-[280px]",
            cell: (idea) => (
              <button
                type="button"
                onClick={() => onOpen(idea.id)}
                className="block max-w-full truncate text-left font-medium hover:text-primary"
              >
                {idea.title || t("planner.untitled")}
              </button>
            ),
          },
          {
            key: "due",
            header: t("calendar.colDue"),
            className: "whitespace-nowrap",
            cell: (idea) =>
              idea.dueDate ? (
                <span
                  className={clsx(
                    isOverdue(idea, today) ? "font-medium text-danger" : "text-muted",
                  )}
                >
                  {date(idea.dueDate)}
                  {isOverdue(idea, today) && (
                    <span className="ml-2 text-xs">{t("calendar.overdue")}</span>
                  )}
                </span>
              ) : (
                <span className="text-muted">{t("calendar.noDue")}</span>
              ),
          },
          {
            key: "stage",
            header: t("calendar.colStage"),
            cell: (idea) => <StageBadge stage={idea.stage} />,
          },
          {
            key: "priority",
            header: t("calendar.colPriority"),
            cell: (idea) => <PriorityBadge priority={idea.priority} />,
          },
          {
            key: "platforms",
            header: t("calendar.colPlatforms"),
            cell: (idea) => (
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
            ),
          },
        ]}
      />
    </Card>
  );
}
