import clsx from "clsx";
import { useTranslation } from "react-i18next";
import EventItems, { type DayItems } from "./EventItems";
import { useFormat } from "@/lib/format";

/* The month as a list: only the days that have something */
export default function EventAgenda({
  days,
  today,
  onOpen,
}: {
  days: DayItems[];
  today: string;
  onOpen: (id: string, seriesDate: string) => void;
}) {
  const { t } = useTranslation();
  const { date } = useFormat();
  const busy = days.filter((d) => d.holidays.length + d.occurrences.length + d.filming.length > 0);

  if (busy.length === 0) return <p className="text-muted">{t("events.empty")}</p>;

  return (
    <ul className="space-y-4">
      {busy.map((items) => (
        <li key={items.day} className="gap-4 sm:flex">
          <p
            className={clsx(
              "mb-1.5 shrink-0 text-sm font-medium first-letter:uppercase sm:w-40 sm:pt-2",
              items.day === today ? "text-primary" : "text-muted",
            )}
          >
            {date(items.day, { weekday: "long", day: "numeric", month: "short" })}
          </p>
          <div className="min-w-0 flex-1">
            <EventItems items={items} roomy onOpen={onOpen} />
          </div>
        </li>
      ))}
    </ul>
  );
}
