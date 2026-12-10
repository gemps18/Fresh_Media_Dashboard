import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import IdeaPicker from "@/components/ui/IdeaPicker";
import ShotList from "./ShotList";
import FilmDayPlan from "./FilmDayPlan";
import FilmSchedule from "./FilmSchedule";
import StatusBoard from "./StatusBoard";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import type { Idea } from "@/types";

const dateInput =
  "h-10 w-full rounded-full bg-canvas px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40";

function ScriptReference({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const setSection = useUiStore((s) => s.setSection);
  const setSelected = useUiStore((s) => s.setSelectedIdea);

  const parts = [
    { label: t("develop.partHook"), text: idea.script.hook || idea.hook },
    { label: t("develop.partMain"), text: idea.script.main },
    { label: t("develop.partCta"), text: idea.script.cta },
  ].filter((p) => p.text.trim());

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-xl font-semibold">{t("film.script")}</h3>
        <button
          type="button"
          onClick={() => {
            setSelected(idea.id);
            setSection("develop");
          }}
          className="text-sm font-medium text-primary hover:underline"
        >
          {t("film.openDevelop")}
        </button>
      </div>
      {parts.length === 0 ? (
        <p className="text-sm text-muted">{t("film.noScript")}</p>
      ) : (
        <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
          {parts.map((p) => (
            <div key={p.label}>
              <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                {p.label}
              </p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{p.text}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function IdeaDates({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const wrongOrder = idea.filmDate && idea.postDate && idea.postDate < idea.filmDate;

  return (
    <Card>
      <h3 className="mb-4 text-xl font-semibold">{t("film.dates")}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="film-date" className="mb-1.5 block text-xs font-medium text-muted">
            {t("film.filmDate")}
          </label>
          <input
            id="film-date"
            type="date"
            value={idea.filmDate ?? ""}
            onChange={(e) => updateIdea(idea.id, { filmDate: e.target.value || undefined })}
            className={dateInput}
          />
        </div>
        <div>
          <label htmlFor="post-date" className="mb-1.5 block text-xs font-medium text-muted">
            {t("film.postDate")}
          </label>
          <input
            id="post-date"
            type="date"
            value={idea.postDate ?? ""}
            onChange={(e) => updateIdea(idea.id, { postDate: e.target.value || undefined })}
            className={dateInput}
          />
        </div>
      </div>
      {wrongOrder && <p className="mt-3 text-sm text-danger">{t("film.dateOrder")}</p>}
    </Card>
  );
}

export default function Film() {
  const { t } = useTranslation();
  return (
    <IdeaPicker title={t("nav.film")}>
      {(idea) => (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <ShotList key={idea.id} idea={idea} />
            <div className="space-y-6">
              <ScriptReference idea={idea} />
              <IdeaDates idea={idea} />
            </div>
          </div>
          <FilmDayPlan idea={idea} />
          <FilmSchedule />
          <StatusBoard />
        </div>
      )}
    </IdeaPicker>
  );
}
