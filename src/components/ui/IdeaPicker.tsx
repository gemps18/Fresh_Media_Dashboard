import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Card from "./Card";
import PageHeader from "./PageHeader";
import { StageBadge } from "./Badge";
import { useActiveAccount } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import type { Idea } from "@/types";

/* Page wrapper for Research, Develop and Film: pick an idea, then show its tools */
export default function IdeaPicker({
  title,
  children,
}: {
  title: string;
  children: (idea: Idea) => ReactNode;
}) {
  const { t } = useTranslation();
  const account = useActiveAccount();
  const allIdeas = usePlannerStore((s) => s.ideas);
  const selectedId = useUiStore((s) => s.selectedIdeaId);
  const setSelected = useUiStore((s) => s.setSelectedIdea);
  const setSection = useUiStore((s) => s.setSection);

  const ideas = allIdeas.filter((i) => i.accountId === account.id);
  const idea = ideas.find((i) => i.id === selectedId) ?? ideas[0];

  if (!idea) {
    return (
      <>
        <PageHeader title={title} />
        <Card>
          <p className="text-muted">{t("planner.noIdeasYet")}</p>
          <button
            type="button"
            onClick={() => setSection("ideas")}
            className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110"
          >
            {t("planner.goToIdeas")}
          </button>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title={title} />
      <Card className="mb-6 flex flex-wrap items-center gap-3">
        <label htmlFor="idea-picker" className="text-sm font-medium">
          {t("planner.pickIdea")}
        </label>
        <select
          id="idea-picker"
          value={idea.id}
          onChange={(e) => setSelected(e.target.value)}
          className="h-10 min-w-[200px] flex-1 cursor-pointer rounded-full bg-canvas px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40 sm:max-w-md"
        >
          {ideas.map((i) => (
            <option key={i.id} value={i.id} className="bg-surface text-ink">
              {i.title || t("planner.untitled")}
            </option>
          ))}
        </select>
        <StageBadge stage={idea.stage} />
      </Card>
      {children(idea)}
    </>
  );
}
