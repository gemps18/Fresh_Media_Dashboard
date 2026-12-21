import clsx from "clsx";
import EventItems, { type DayItems } from "./EventItems";
import { fromISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";

export default function EventMonth({
  days,
  month,
  today,
  onOpen,
}: {
  days: DayItems[];
  month: string; // YYYY-MM
  today: string;
  onOpen: (id: string, seriesDate: string) => void;
}) {
  const { date } = useFormat();

  return (
    <div className="overflow-x-auto p-0.5">
      <div className="min-w-[680px]">
        <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted capitalize">
          {days.slice(0, 7).map(({ day }) => (
            <span key={day}>{date(day, { weekday: "short" })}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {days.map((items) => (
            <div
              key={items.day}
              className={clsx(
                "min-h-[104px] min-w-0 rounded-xl bg-canvas p-2",
                !items.day.startsWith(month) && "opacity-50",
                items.day === today && "ring-2 ring-primary/60",
              )}
            >
              <p
                className={clsx(
                  "mb-1 text-xs",
                  items.day === today ? "font-bold text-primary" : "text-muted",
                )}
              >
                {fromISO(items.day).getDate()}
              </p>
              <EventItems items={items} onOpen={onOpen} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
