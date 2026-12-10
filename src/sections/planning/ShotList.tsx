import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { Idea, Shot } from "@/types";

export default function ShotList({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const [text, setText] = useState("");

  const shots = idea.shots;
  const done = shots.filter((s) => s.done).length;
  const setShots = (next: Shot[]) => updateIdea(idea.id, { shots: next });

  const add = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setShots([...shots, { id: crypto.randomUUID(), text: value, done: false }]);
    setText("");
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= shots.length) return;
    const next = [...shots];
    [next[index], next[target]] = [next[target], next[index]];
    setShots(next);
  };

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("film.shotList")}</h3>
      <p className="mb-4 text-sm text-muted">
        {t("film.shotsDone", { done, total: shots.length })}
      </p>

      {shots.length > 0 && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full rounded-full bg-success transition-[width] duration-300"
            style={{ width: `${(done / shots.length) * 100}%` }}
          />
        </div>
      )}

      <form onSubmit={add} className="mb-4 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("film.addShotPlaceholder")}
          aria-label={t("film.addShotPlaceholder")}
          className="h-10 min-w-0 flex-1 rounded-full bg-canvas px-4 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="submit"
          className="rounded-full bg-primary px-5 text-sm font-medium text-white hover:brightness-110"
        >
          {t("film.addShot")}
        </button>
      </form>

      {shots.length === 0 ? (
        <p className="text-sm text-muted">{t("film.noShots")}</p>
      ) : (
        <ul className="space-y-2">
          {shots.map((shot, i) => (
            <li
              key={shot.id}
              className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5 text-sm"
            >
              <input
                type="checkbox"
                checked={shot.done}
                onChange={() =>
                  setShots(shots.map((s) => (s.id === shot.id ? { ...s, done: !s.done } : s)))
                }
                aria-label={t("film.toggleShot")}
                className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
              />
              <span className="w-5 shrink-0 text-xs text-muted">{i + 1}</span>
              <span
                className={clsx(
                  "min-w-0 flex-1 break-words",
                  shot.done && "text-muted line-through",
                )}
              >
                {shot.text}
              </span>
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label={t("film.moveUp")}
                title={t("film.moveUp")}
                className="text-muted hover:text-ink disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === shots.length - 1}
                aria-label={t("film.moveDown")}
                title={t("film.moveDown")}
                className="text-muted hover:text-ink disabled:opacity-30"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShots(shots.filter((s) => s.id !== shot.id))}
                aria-label={t("film.deleteShot")}
                title={t("film.deleteShot")}
                className="text-muted hover:text-danger"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
