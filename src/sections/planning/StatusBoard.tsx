import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { useAccountIdeas, usePlannerStore } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import { PLATFORM_META } from "@/lib/platforms";
import { STAGE_COLOR } from "@/lib/planner";
import type { Idea, Stage } from "@/types";

const BOARD: Stage[] = ["needToFilm", "filming", "editing", "posted"];

export default function StatusBoard() {
  const { t } = useTranslation();
  const ideas = useAccountIdeas();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const setSelected = useUiStore((s) => s.setSelectedIdea);

  const move = (idea: Idea, dir: -1 | 1) => {
    const next = BOARD[BOARD.indexOf(idea.stage) + dir];
    if (next) updateIdea(idea.id, { stage: next });
  };

  const arrow =
    "rounded-full p-1.5 text-muted hover:bg-canvas hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <Card>
      <h3 className="mb-4 text-xl font-semibold">{t("film.tracker")}</h3>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {BOARD.map((stage, col) => {
          const items = ideas.filter((i) => i.stage === stage);
          return (
            <section key={stage} className="rounded-2xl bg-canvas p-3">
              <div className="mb-3 flex items-center gap-2 px-1">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: STAGE_COLOR[stage] }}
                />
                <h4 className="text-sm font-semibold">{t(`planner.stages.${stage}`)}</h4>
                <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs text-muted">
                  {items.length}
                </span>
              </div>
              {items.length === 0 ? (
                <p className="px-1 py-3 text-xs text-muted">{t("film.trackerEmpty")}</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((idea) => (
                    <li key={idea.id} className="rounded-xl bg-surface p-3">
                      <button
                        type="button"
                        onClick={() => setSelected(idea.id)}
                        className="mb-2 block w-full text-left text-sm leading-snug font-medium hover:text-primary"
                      >
                        {idea.title || t("planner.untitled")}
                      </button>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          {idea.platforms.map((p) => (
                            <span
                              key={p}
                              title={PLATFORM_META[p].name}
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: PLATFORM_META[p].color }}
                            />
                          ))}
                        </span>
                        <span className="flex items-center">
                          <button
                            type="button"
                            onClick={() => move(idea, -1)}
                            disabled={col === 0}
                            aria-label={t("film.moveBack")}
                            title={t("film.moveBack")}
                            className={arrow}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => move(idea, 1)}
                            disabled={col === BOARD.length - 1}
                            aria-label={t("film.moveForward")}
                            title={t("film.moveForward")}
                            className={arrow}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted">{t("film.trackerNote")}</p>
    </Card>
  );
}
