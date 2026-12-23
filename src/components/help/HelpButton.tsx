import { CircleQuestionMark } from "lucide-react";
import { useTranslation } from "react-i18next";
import { knownSection } from "@/sections";
import { useHelpStore } from "@/store/useHelpStore";
import { useUiStore } from "@/store/useUiStore";

/* Opens the guide for the page on screen. The other guides are one click away from there. */
export default function HelpButton() {
  const { t } = useTranslation();
  const openHelp = useHelpStore((s) => s.openHelp);

  return (
    <button
      type="button"
      data-tour="help"
      onClick={() => openHelp(knownSection(useUiStore.getState().activeSection))}
      aria-haspopup="dialog"
      aria-label={t("help.title")}
      title={t("help.title")}
      className="rounded-full p-1.5 hover:bg-canvas"
    >
      <CircleQuestionMark className="h-5 w-5" />
    </button>
  );
}
