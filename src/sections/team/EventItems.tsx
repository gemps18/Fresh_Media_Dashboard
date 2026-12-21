import clsx from "clsx";
import { Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAccountStore } from "@/store/useAccountStore";
import { useUiStore } from "@/store/useUiStore";
import { KIND_COLOR, type Occurrence } from "@/lib/events";
import { useFormat } from "@/lib/format";
import type { Holiday, HolidayRegion } from "@/lib/holidays";

export interface FilmDay {
  day: string;
  accountId: string;
  client: string;
  count: number; // ideas with this filming date
}

/* Everything that happens on one day */
export interface DayItems {
  day: string;
  holidays: Holiday[];
  occurrences: Occurrence[];
  filming: FilmDay[];
}

const chip =
  "w-full rounded-md border-l-[3px] bg-surface px-1.5 py-1 text-left text-[11px] font-medium text-ink";

/* Yellow for the Philippines, red for Spain (Catalonia included) */
const HOLIDAY_STYLE: Record<HolidayRegion, string> = {
  ph: "bg-[#ffe27a] text-[#5c4300]",
  es: "bg-danger text-white",
  ct: "bg-danger text-white",
};

/* The small entries inside a day, shared by the month and the list */
export default function EventItems({
  items,
  roomy = false,
  onOpen,
}: {
  items: DayItems;
  roomy?: boolean; // the list has space for larger text and full titles
  onOpen: (id: string, seriesDate: string) => void;
}) {
  const { t } = useTranslation();
  const { locale } = useFormat();
  const setActive = useAccountStore((s) => s.setActiveAccount);
  const accounts = useAccountStore((s) => s.accounts);
  const setSection = useUiStore((s) => s.setSection);

  const time = (ms: number) =>
    new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(ms);
  /* Two lines at most in the month, everything in the list */
  const text = roomy ? "block break-words" : "line-clamp-2 break-words";
  const size = roomy ? "bg-canvas px-3 py-2 text-sm" : "";

  return (
    <div className="space-y-1">
      {items.holidays.map((h) => {
        const name = t(`events.holidays.${h.key}`);
        const region = t(`events.regions.${h.region}`);
        return (
          <p
            key={`${h.region}-${h.key}`}
            title={`${name} · ${region}`}
            className={clsx(
              "rounded-md px-1.5 py-1 font-medium",
              HOLIDAY_STYLE[h.region],
              roomy ? "px-3 py-2 text-sm" : "text-[11px]",
            )}
          >
            <span className={text}>
              <span className="font-bold">
                {roomy ? `${region}:` : t(`events.regionCodes.${h.region}`)}
              </span>{" "}
              {name}
            </span>
          </p>
        );
      })}
      {items.occurrences.map(({ event, seriesDate, start, end }) => {
        const title = event.title || t("events.untitled");
        const client = accounts.find((a) => a.id === event.accountId)?.name;
        const when = start === undefined ? "" : time(start);
        const range = end === undefined ? when : `${when}–${time(end)}`;
        return (
          <button
            key={`${event.id}-${seriesDate}`}
            type="button"
            onClick={() => onOpen(event.id, seriesDate)}
            title={[range, title, client, t(`events.kind.${event.kind}`)]
              .filter(Boolean)
              .join(" · ")}
            className={clsx(chip, size, "hover:brightness-95")}
            style={{ borderLeftColor: KIND_COLOR[event.kind] }}
          >
            <span className={text}>
              {when && <span className="text-muted">{roomy ? range : when} </span>}
              {event.meetUrl && <Video className="mr-1 inline h-3 w-3 text-muted" aria-hidden />}
              {title}
              {roomy && client && <span className="ml-2 text-muted">{client}</span>}
            </span>
          </button>
        );
      })}
      {items.filming.map((f) => {
        const title = t("events.filming", { client: f.client, count: f.count });
        return (
          <button
            key={f.accountId}
            type="button"
            onClick={() => {
              setActive(f.accountId);
              setSection("film");
            }}
            title={`${title} · ${t("events.fromPlanner")}`}
            className={clsx(chip, size, "border-dashed hover:brightness-95")}
            style={{ borderLeftColor: KIND_COLOR.shoot }}
          >
            <span className={text}>{title}</span>
          </button>
        );
      })}
    </div>
  );
}
