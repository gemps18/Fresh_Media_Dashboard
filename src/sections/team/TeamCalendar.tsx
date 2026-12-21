import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import FilterChips, { type Chip } from "@/components/ui/FilterChips";
import PageHeader from "@/components/ui/PageHeader";
import EventAgenda from "./EventAgenda";
import EventMonth from "./EventMonth";
import EventPanel from "./EventPanel";
import type { DayItems } from "./EventItems";
import { useAccountStore } from "@/store/useAccountStore";
import { useEventStore } from "@/store/useEventStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { addMonths, fromISO, monthGrid, todayISO } from "@/lib/dates";
import { EVENT_KINDS, TEAM_ZONES, occurrencesBetween, viewerZone } from "@/lib/events";
import { useFormat } from "@/lib/format";
import { holidaysBetween } from "@/lib/holidays";
import type { EventKind } from "@/types";

type View = "month" | "agenda";

const VIEWS = [
  { id: "month", icon: CalendarDays },
  { id: "agenda", icon: List },
] as const;

const input =
  "h-11 w-full rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";
const label = "mb-1.5 block px-2 text-xs font-medium text-muted";

function AddEvent({ onAdded }: { onAdded: (id: string, date: string) => void }) {
  const { t } = useTranslation();
  const addEvent = useEventStore((s) => s.addEvent);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<EventKind>("meeting");
  const [date, setDate] = useState(todayISO);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !date) return;
    const id = addEvent({
      kind,
      title: trimmed,
      date,
      start: start || undefined,
      end: (start && end) || undefined,
      timeZone: viewerZone(),
      weekly: kind === "team",
    });
    setTitle("");
    setStart("");
    setEnd("");
    onAdded(id, date);
  };

  return (
    <Card className="mb-6">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-[2]">
          <label htmlFor="new-event-title" className={label}>
            {t("events.fieldTitle")}
          </label>
          <input
            id="new-event-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("events.titlePlaceholder")}
            className={input}
          />
        </div>
        <div className="min-w-[170px] flex-1">
          <label htmlFor="new-event-kind" className={label}>
            {t("events.fieldKind")}
          </label>
          <select
            id="new-event-kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as EventKind)}
            className={clsx(input, "cursor-pointer")}
          >
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`events.kind.${k}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[150px] flex-1">
          <label htmlFor="new-event-date" className={label}>
            {t("events.fieldDate")}
          </label>
          <input
            id="new-event-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={input}
          />
        </div>
        <div className="min-w-[115px]">
          <label htmlFor="new-event-start" className={label}>
            {t("events.fieldStart")}
          </label>
          <input
            id="new-event-start"
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className={input}
          />
        </div>
        <div className="min-w-[115px]">
          <label htmlFor="new-event-end" className={label}>
            {t("events.fieldEnd")}
          </label>
          <input
            id="new-event-end"
            type="time"
            value={end}
            disabled={!start}
            onChange={(e) => setEnd(e.target.value)}
            className={clsx(input, "disabled:opacity-50")}
          />
        </div>
        <button
          type="submit"
          className="flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-white hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          {t("events.add")}
        </button>
      </form>
      <p className="mt-3 px-2 text-xs text-muted">{t("events.addHint")}</p>
    </Card>
  );
}

/* Like the to-do list, this page shows every client at once and ignores the account switcher */
export default function TeamCalendar() {
  const { t } = useTranslation();
  const { locale } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const ideas = usePlannerStore((s) => s.ideas);
  const { available, events } = useEventStore();
  const today = todayISO();

  const [anchor, setAnchor] = useState(today);
  const [view, setView] = useState<View>(() => (window.innerWidth < 768 ? "agenda" : "month"));
  const [kind, setKind] = useState<"all" | EventKind>("all");
  const [holidays, setHolidays] = useState({ ph: true, es: true });
  const [open, setOpen] = useState<{ id: string; seriesDate: string } | null>(null);

  const header = (
    <PageHeader
      title={t("nav.schedule")}
      context={t("tasks.allClients")}
      actions={
        available && (
          <div
            role="group"
            aria-label={t("calendar.views")}
            className="inline-flex rounded-full bg-surface p-1"
          >
            {VIEWS.map(({ id, icon: Icon }) => {
              const name = t(id === "month" ? "calendar.month" : "calendar.list");
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  aria-label={name}
                  title={name}
                  onClick={() => setView(id)}
                  className={clsx(
                    "rounded-full p-2 transition-colors",
                    view === id ? "bg-primary text-white" : "text-ink hover:bg-canvas",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        )
      }
    />
  );

  if (!available) {
    return (
      <>
        {header}
        <Card>
          <h2 className="font-semibold">{t("events.setupTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("events.setupHint")}</p>
        </Card>
      </>
    );
  }

  const grid = monthGrid(anchor);
  const month = anchor.slice(0, 7);
  const inMonth = (day: string) => day.startsWith(month);
  const from = grid[0];
  const to = grid[grid.length - 1];

  const occurrences = occurrencesBetween(events, from, to);

  /* Filming dates set in the content planner count as shoots: one entry per client and day */
  const filming = new Map<string, { day: string; accountId: string; count: number }>();
  for (const idea of ideas) {
    const day = idea.filmDate;
    if (!day || day < from || day > to) continue;
    const key = `${day} ${idea.accountId}`;
    const entry = filming.get(key) ?? { day, accountId: idea.accountId, count: 0 };
    filming.set(key, { ...entry, count: entry.count + 1 });
  }
  const filmDays = [...filming.values()];

  /* The numbers on the filters are for the month on screen */
  const countOf = (k: EventKind) =>
    occurrences.filter((o) => o.event.kind === k && inMonth(o.day)).length +
    (k === "shoot" ? filmDays.filter((f) => inMonth(f.day)).length : 0);
  const kinds: Chip[] = EVENT_KINDS.map((k) => ({
    value: k,
    label: t(`events.kinds.${k}`),
    count: countOf(k),
  }));
  const chips: Chip[] = [
    { value: "all", label: t("calendar.all"), count: kinds.reduce((sum, c) => sum + c.count, 0) },
    ...kinds,
  ];

  const shownHolidays = holidaysBetween(from, to).filter((h) =>
    h.region === "ph" ? holidays.ph : holidays.es,
  );
  const days: DayItems[] = grid.map((day) => ({
    day,
    holidays: shownHolidays.filter((h) => h.day === day),
    occurrences: occurrences.filter(
      (o) => o.day === day && (kind === "all" || o.event.kind === kind),
    ),
    filming:
      kind === "all" || kind === "shoot"
        ? filmDays
            .filter((f) => f.day === day)
            .map((f) => ({
              ...f,
              client: accounts.find((a) => a.id === f.accountId)?.name ?? "–",
            }))
        : [],
  }));

  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    fromISO(anchor),
  );
  const zone = viewerZone();
  const zoneName = TEAM_ZONES.includes(zone) ? t(`events.zones.${zone}`) : zone.replace(/_/g, " ");
  const nav = "rounded-full bg-canvas p-2 hover:brightness-95";
  const onOpen = (id: string, seriesDate: string) => setOpen({ id, seriesDate });

  return (
    <>
      {header}

      {/* The new event opens right away, to add the people, the client and the Meet link */}
      <AddEvent
        onAdded={(id, date) => {
          setKind("all");
          setAnchor(date);
          setOpen({ id, seriesDate: date });
        }}
      />

      <div className="mb-6 space-y-3">
        <FilterChips
          label={t("events.show")}
          chips={chips}
          value={kind}
          onChange={(value) => setKind(value as "all" | EventKind)}
        />
        <div
          role="group"
          aria-label={t("events.holidaysLabel")}
          className="flex flex-wrap items-center gap-x-5 gap-y-2"
        >
          <span className="w-full shrink-0 text-xs font-medium text-muted sm:w-24">
            {t("events.holidaysLabel")}
          </span>
          {(["ph", "es"] as const).map((region) => (
            <label key={region} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={holidays[region]}
                onChange={() => setHolidays((h) => ({ ...h, [region]: !h[region] }))}
                className="h-4 w-4 accent-primary"
              />
              <span
                className={clsx(
                  "h-2.5 w-2.5 rounded-full",
                  region === "ph" ? "bg-warning" : "bg-danger",
                )}
              />
              {t(`events.regions.${region}`)}
            </label>
          ))}
        </div>
      </div>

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
          <h3 className="ml-2 text-lg font-semibold first-letter:uppercase">{title}</h3>
        </div>

        {view === "month" ? (
          <EventMonth days={days} month={month} today={today} onOpen={onOpen} />
        ) : (
          <EventAgenda days={days.filter((d) => inMonth(d.day))} today={today} onOpen={onOpen} />
        )}

        <p className="mt-4 text-xs text-muted">
          {t("events.zoneNote", { zone: zoneName })} {t("events.eidNote")}
        </p>
      </Card>

      <EventPanel
        event={events.find((x) => x.id === open?.id) ?? null}
        seriesDate={open?.seriesDate ?? ""}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
