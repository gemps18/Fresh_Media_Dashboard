import { useState, type FormEvent, type ReactNode } from "react";
import clsx from "clsx";
import { PenLine, Search, Trash2, Video, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import SidePanel from "@/components/ui/SidePanel";
import { useActiveAccount } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms } from "@/lib/stats";
import { PRIORITIES, STAGES, normalizeTag } from "@/lib/planner";
import type { Idea, Platform, SectionId, Stage } from "@/types";

const field =
  "w-full rounded-xl bg-canvas px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function PanelBody({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const { t } = useTranslation();
  const account = useActiveAccount();
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const removeIdea = usePlannerStore((s) => s.removeIdea);
  const setSelectedIdea = useUiStore((s) => s.setSelectedIdea);
  const setSection = useUiStore((s) => s.setSection);

  const [tagText, setTagText] = useState("");
  const [confirming, setConfirming] = useState(false);

  const platforms = activePlatforms(account);
  const patch = (p: Partial<Idea>) => updateIdea(idea.id, p);

  const togglePlatform = (p: Platform) =>
    patch({
      platforms: idea.platforms.includes(p)
        ? idea.platforms.filter((x) => x !== p)
        : [...idea.platforms, p],
    });

  const addTag = (e: FormEvent) => {
    e.preventDefault();
    const tag = normalizeTag(tagText);
    if (tag && !idea.tags.includes(tag)) patch({ tags: [...idea.tags, tag] });
    setTagText("");
  };

  const go = (section: SectionId) => {
    setSelectedIdea(idea.id);
    setSection(section);
  };

  const segment = (active: boolean) =>
    clsx(
      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
      active ? "bg-primary text-white" : "bg-canvas text-ink hover:brightness-95",
    );

  return (
    <div className="space-y-5">
      <Field label={t("planner.fieldTitle")} htmlFor="idea-title">
        <input
          id="idea-title"
          value={idea.title}
          onChange={(e) => patch({ title: e.target.value })}
          className={field}
        />
      </Field>

      <Field label={t("planner.fieldHook")} htmlFor="idea-hook">
        <textarea
          id="idea-hook"
          rows={2}
          value={idea.hook}
          onChange={(e) => patch({ hook: e.target.value })}
          className={clsx(field, "resize-y")}
        />
      </Field>

      <Field label={t("planner.fieldPlatforms")}>
        <div className="flex flex-wrap gap-2">
          {platforms.map((p) => {
            const on = idea.platforms.includes(p);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => togglePlatform(p)}
                className={clsx(segment(on), "flex items-center gap-2")}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full ring-2 ring-white/70"
                  style={{ backgroundColor: PLATFORM_META[p].color }}
                />
                {PLATFORM_META[p].name}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label={t("planner.fieldPriority")}>
        <div className="flex flex-wrap gap-2">
          {PRIORITIES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={idea.priority === p}
              onClick={() => patch({ priority: p })}
              className={segment(idea.priority === p)}
            >
              {t(`planner.priorities.${p}`)}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("planner.fieldStage")} htmlFor="idea-stage">
          <select
            id="idea-stage"
            value={idea.stage}
            onChange={(e) => patch({ stage: e.target.value as Stage })}
            className={clsx(field, "cursor-pointer")}
          >
            {STAGES.map((s) => (
              <option key={s} value={s} className="bg-surface text-ink">
                {t(`planner.stages.${s}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("planner.fieldDue")} htmlFor="idea-due">
          <input
            id="idea-due"
            type="date"
            value={idea.dueDate ?? ""}
            onChange={(e) => patch({ dueDate: e.target.value || undefined })}
            className={field}
          />
        </Field>
      </div>

      <Field label={t("planner.fieldTags")}>
        {idea.tags.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {idea.tags.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-canvas py-1 pl-3 pr-1.5 text-xs">
                #{tag}
                <button
                  type="button"
                  aria-label={t("planner.removeTag", { tag })}
                  onClick={() => patch({ tags: idea.tags.filter((x) => x !== tag) })}
                  className="rounded-full p-0.5 hover:bg-surface"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <form onSubmit={addTag}>
          <input
            value={tagText}
            onChange={(e) => setTagText(e.target.value)}
            placeholder={t("planner.addTagPlaceholder")}
            className={field}
          />
        </form>
      </Field>

      <div>
        <p className="mb-2 text-xs font-medium text-muted">{t("planner.workOn")}</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["research", Search],
              ["develop", PenLine],
              ["film", Video],
            ] as const
          ).map(([section, Icon]) => (
            <button
              key={section}
              type="button"
              onClick={() => go(section)}
              className="flex items-center gap-2 rounded-full bg-primary-soft px-4 py-1.5 text-xs font-semibold text-primary hover:brightness-95"
            >
              <Icon className="h-4 w-4" />
              {t(`nav.${section}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-canvas pt-5">
        {confirming ? (
          <div className="space-y-3">
            <p className="text-sm">{t("planner.confirmDelete")}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  removeIdea(idea.id);
                  onClose();
                }}
                className="rounded-full bg-danger px-4 py-1.5 text-sm font-medium text-white"
              >
                {t("planner.confirmYes")}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full bg-canvas px-4 py-1.5 text-sm font-medium"
              >
                {t("planner.cancel")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex items-center gap-2 text-sm font-medium text-danger hover:underline"
          >
            <Trash2 className="h-4 w-4" />
            {t("planner.delete")}
          </button>
        )}
      </div>
    </div>
  );
}

export default function IdeaPanel({ idea, onClose }: { idea: Idea | null; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <SidePanel open={idea !== null} onClose={onClose} title={t("planner.ideaDetails")}>
      {idea && <PanelBody key={idea.id} idea={idea} onClose={onClose} />}
    </SidePanel>
  );
}