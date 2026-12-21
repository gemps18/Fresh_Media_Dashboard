import { addDays, fromISO, toISO } from "@/lib/dates";

export type HolidayRegion = "ph" | "es" | "ct"; // Philippines, Spain, Catalonia only

export interface Holiday {
  day: string; // YYYY-MM-DD
  region: HolidayRegion;
  key: string; // the name, under "events.holidays" in the translation files
}

/* Philippine holidays with no fixed rule. The government announces them each year
   (Eid only a few days before), so add the new dates here.
   2026: Proclamations 1006 and 1264. 2027: Proclamation 1427, Eid dates still to come. */
const PROCLAIMED: Array<[day: string, key: string]> = [
  ["2026-02-17", "chineseNewYear"],
  ["2026-05-27", "eidAdha"],
  ["2027-02-06", "chineseNewYear"],
];

const PH_FIXED: Array<[monthDay: string, key: string]> = [
  ["01-01", "newYear"],
  ["04-09", "valor"],
  ["05-01", "labour"],
  ["06-12", "phIndependence"],
  ["08-21", "ninoy"],
  ["11-01", "allSaints"],
  ["11-02", "allSouls"],
  ["11-30", "bonifacio"],
  ["12-08", "immaculate"],
  ["12-24", "christmasEve"],
  ["12-25", "christmas"],
  ["12-30", "rizal"],
  ["12-31", "newYearsEve"],
];

const ES_FIXED: Array<[monthDay: string, key: string]> = [
  ["01-01", "newYear"],
  ["01-06", "epiphany"],
  ["05-01", "labour"],
  ["08-15", "assumption"],
  ["10-12", "esNational"],
  ["11-01", "allSaints"],
  ["12-06", "constitution"],
  ["12-08", "immaculate"],
  ["12-25", "christmas"],
];

const CT_FIXED: Array<[monthDay: string, key: string]> = [
  ["06-24", "santJoan"],
  ["09-11", "diada"],
  ["12-26", "santEsteve"],
];

/* Easter Sunday (the standard Gregorian calculation) */
export function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = Math.floor((a + 11 * d + 22 * e) / 451);
  /* Days after 22 March, the earliest possible Easter */
  return addDays(`${year}-03-22`, d + e - 7 * f);
}

function lastMondayOfAugust(year: number) {
  const d = fromISO(`${year}-08-31`);
  d.setDate(31 - ((d.getDay() + 6) % 7));
  return toISO(d);
}

function holidaysOf(year: number): Holiday[] {
  const sunday = easter(year);
  const fixed = (list: Array<[string, string]>, region: HolidayRegion): Holiday[] =>
    list.map(([monthDay, key]) => ({ day: `${year}-${monthDay}`, region, key }));

  return [
    ...fixed(PH_FIXED, "ph"),
    { day: addDays(sunday, -3), region: "ph", key: "maundyThursday" },
    { day: addDays(sunday, -2), region: "ph", key: "goodFriday" },
    { day: addDays(sunday, -1), region: "ph", key: "blackSaturday" },
    { day: lastMondayOfAugust(year), region: "ph", key: "phHeroes" },
    ...PROCLAIMED.filter(([day]) => day.startsWith(`${year}-`)).map(([day, key]): Holiday => ({
      day,
      region: "ph",
      key,
    })),
    ...fixed(ES_FIXED, "es"),
    { day: addDays(sunday, -2), region: "es", key: "goodFriday" },
    ...fixed(CT_FIXED, "ct"),
    { day: addDays(sunday, 1), region: "ct", key: "easterMonday" },
  ];
}

/* Every holiday from `from` to `to`, both included */
export function holidaysBetween(from: string, to: string): Holiday[] {
  const out: Holiday[] = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y += 1) {
    out.push(...holidaysOf(y).filter((h) => h.day >= from && h.day <= to));
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}
