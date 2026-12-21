import { useTranslation } from "react-i18next";

const FORMATS = [
  "talkingHead",
  "skit",
  "tutorial",
  "behindScenes",
  "trend",
  "carousel",
  "photo",
  "story",
] as const;

/* Suggestions for a format input; any other text can be typed too */
export default function FormatOptions({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <datalist id={id}>
      {FORMATS.map((f) => (
        <option key={f} value={t(`bank.formats.${f}`)} />
      ))}
    </datalist>
  );
}
