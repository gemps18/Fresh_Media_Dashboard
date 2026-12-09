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
    dec: (n: number) =>
        new Intl.NumberFormat(locale, { maximumFractionDigits: 1}).format(n),
    pct: (ratio: number) =>
        new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(ratio),
    signedPct: (ratio: number) =>
        new Intl.NumberFormat(locale, {
            style: "percent",
            maximumFractionDigits: 0,
            signDisplay: "exceptZero",
        }).format(ratio),
    date: (input: string | number, options?: Intl.DateTimeFormatOptions) => {
      const d = typeof input === "string" ? new Date(`${input}T00:00:00`) : new Date(input);
      return new Intl.DateTimeFormat(
        locale,
        options ?? { day: "numeric", month: "short", year: "numeric" },
      ).format(d);
    },
  };
}