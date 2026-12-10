/* Dates are stored as "YYYY-MM-DD" text, always in the user's local time */

export const toISO = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const fromISO = (iso: string) => new Date(`${iso}T00:00:00`);

export const todayISO = () => toISO(new Date());

export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

/* Weeks start on Monday */
export const startOfWeek = (iso: string) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
};

export const addMonths = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toISO(d);
};

/* Six full weeks that cover the month of the given date */
export const monthGrid = (iso: string) => {
  const first = fromISO(iso);
  first.setDate(1);
  const start = startOfWeek(toISO(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};
