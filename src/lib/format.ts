import { useTranslation } from "react-i18next";

/* Number and date formatting that follows the selected language */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "en";

  return {
    locale,
    num: (n: number) => new Intl.NumberFormat(locale).format(n),
    compact: (n: number) =>
      new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n),
    dec: (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n),
    pct: (ratio: number) =>
      new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(ratio),
    signedPct: (ratio: number) =>
      new Intl.NumberFormat(locale, {
        style: "percent",
        maximumFractionDigits: 0,
        signDisplay: "exceptZero",
      }).format(ratio),
    /* Euros, with cents only when there are any */
    money: (n: number) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(n),
    /* "5 minutes ago", "3 hours ago", "yesterday" for a moment in the past */
    ago: (iso: string, now = Date.now()) => {
      const seconds = Math.round((Date.parse(iso) - now) / 1000);
      const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
      if (seconds > -60) return rtf.format(-1, "minute");
      if (seconds > -3600) return rtf.format(Math.round(seconds / 60), "minute");
      if (seconds > -86_400) return rtf.format(Math.round(seconds / 3600), "hour");
      return rtf.format(Math.round(seconds / 86_400), "day");
    },
    dateTime: (iso: string) =>
      new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(iso),
      ),
    time: (iso: string) =>
      new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(new Date(iso)),
    date: (input: string | number, options?: Intl.DateTimeFormatOptions) => {
      const d = typeof input === "string" ? new Date(`${input}T00:00:00`) : new Date(input);
      return new Intl.DateTimeFormat(
        locale,
        options ?? { day: "numeric", month: "short", year: "numeric" },
      ).format(d);
    },
  };
}
