import { useTranslation } from "react-i18next";

const languages = [
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "ca", label: "CA" },
];

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  return (
    <select
      aria-label={t("topbar.language")}
      value={i18n.resolvedLanguage}
      onChange={(e) => i18n.changeLanguage(e.target.value)}
      className="h-9 cursor-pointer rounded-full bg-canvas px-3 text-sm font-medium text-ink outline-none"
    >
      {languages.map((l) => (
        <option key={l.code} value={l.code} className="bg-surface text-ink">
          {l.label}
        </option>
      ))}
    </select>
  );
}
