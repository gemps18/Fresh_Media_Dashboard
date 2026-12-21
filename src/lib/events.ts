import { addDays, toISO } from "@/lib/dates";
import type { EventKind, TeamEvent } from "@/types";

export const EVENT_KINDS: EventKind[] = ["team", "meeting", "client", "shoot"];

export const KIND_COLOR: Record<EventKind, string> = {
  team: "var(--primary)",
  meeting: "#8e5bd0",
  client: "var(--success)",
  shoot: "var(--warning)",
};

/* The team works from Spain and the Philippines, so every time belongs to a time zone */
export const TEAM_ZONES = ["Europe/Madrid", "Asia/Manila"];

export const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone !== "";
  } catch {
    return false;
  }
};

/* How far ahead of UTC a zone is at a given moment, in milliseconds */
function zoneOffset(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(ms);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return wall - Math.floor(ms / 1000) * 1000;
}

/* Where the viewer is. Windows calls Spain's zone "Europe/Paris", so a zone whose clocks match
   one of the team's in winter and summer counts as that one. */
export function viewerZone() {
  const own = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const year = new Date().getFullYear();
  const moments = [Date.UTC(year, 0, 1), Date.UTC(year, 6, 1)];
  const same = (zone: string) =>
    moments.every((ms) => zoneOffset(ms, zone) === zoneOffset(ms, own));
  return TEAM_ZONES.find(same) ?? own;
}

/* The moment when the clocks of a zone show this date and time */
export function toInstant(date: string, time: string, timeZone: string) {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const guess = wall - zoneOffset(wall, timeZone);
  return wall - zoneOffset(guess, timeZone); // a second pass, for days when the clocks change
}

/* One date of an event, placed on the viewer's own calendar */
export interface Occurrence {
  event: TeamEvent;
  seriesDate: string; // the date in the event's own time zone, which is what gets skipped
  day: string; // the date where the viewer is
  start?: number; // missing for all-day events
  end?: number;
}

function occurrence(event: TeamEvent, date: string): Occurrence {
  if (!event.start) return { event, seriesDate: date, day: date };
  const start = toInstant(date, event.start, event.timeZone);
  /* An end before the start means it runs past midnight */
  const end = event.end
    ? toInstant(event.end > event.start ? date : addDays(date, 1), event.end, event.timeZone)
    : undefined;
  return { event, seriesDate: date, day: toISO(new Date(start)), start, end };
}

/* Every date from `from` to `to` (both included) on which these events happen, in order */
export function occurrencesBetween(events: TeamEvent[], from: string, to: string): Occurrence[] {
  /* One day of margin: an event can fall on another date where the viewer is */
  const first = addDays(from, -1);
  const last = addDays(to, 1);
  const out: Occurrence[] = [];
  for (const event of events) {
    if (!event.weekly) {
      if (event.date >= first && event.date <= last) out.push(occurrence(event, event.date));
      continue;
    }
    const stop = event.until && event.until < last ? event.until : last;
    const gap = Math.floor((Date.parse(first) - Date.parse(event.date)) / (7 * 86_400_000));
    for (let d = addDays(event.date, Math.max(0, gap) * 7); d <= stop; d = addDays(d, 7)) {
      if (d >= first && !event.skipped.includes(d)) out.push(occurrence(event, d));
    }
  }
  return out
    .filter((o) => o.day >= from && o.day <= to)
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        (a.start ?? 0) - (b.start ?? 0) ||
        a.event.title.localeCompare(b.event.title),
    );
}
