import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { CalendarDays, LayoutGrid, List, Plus, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import { PriorityBadge, StageBadge } from "@/components/ui/Badge";
import IdeaPanel from "./IdeaPanel";
import { useActiveAccount } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms } from "@/lib/stats";
import { PRIORITIES, STAGES, allTags, filterIdeas, type IdeaFilters } from "@/lib/planner";
import type { Idea, Platform } from "@/types";

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 cursor-pointer rounded-full bg-surface px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-surface text-ink">
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function PlatformDots({ platforms }: { platforms: Platform[] }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {platforms.map((p) => (
        <span
          key={p}
          title={PLATFORM_META[p].name}
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: PLATFORM_META[p].color }}
        />
      ))}
    </span>
  );
}

function IdeaCard({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  const { t } = useTranslation();
  const { date } = useFormat();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full flex-col gap-3 rounded-[20px] bg-surface p-5 text-left transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className="flex flex-wrap items-center gap-2">
        <PriorityBadge priority={idea.priority} />
        <StageBadge stage={idea.stage} />
      </span>
      <span className="block text-lg leading-snug font-semibold">
        {idea.title || t("planner.untitled")}
      </span>
      {idea.hook && <span className="line-clamp-2 block text-sm text-muted">{idea.hook}</span>}
      <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted">
        <PlatformDots platforms={idea.platforms} />
        {idea.dueDate && (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            {date(idea.dueDate)}
          </span>
        )}
        {idea.tags.map((tag) => (
          <span key={tag}>#{tag}</span>
        ))}
      </span>
    </button>
  );
}

function IdeaRow({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  const { t } = useTranslation();
  const { date } = useFormat();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 border-b border-canvas/60 px-2 py-3 text-left last:border-0 hover:bg-canvas/50"
    >
      <span className="min-w-[200px] flex-1">
        <span className="block truncate font-medium">{idea.title || t("planner.untitled")}</span>
        {idea.hook && <span className="block truncate text-sm text-muted">{idea.hook}</span>}
      </span>
      <PlatformDots platforms={idea.platforms} />
      {idea.dueDate && <span className="text-xs text-muted">{date(idea.dueDate)}</span>}
      <PriorityBadge priority={idea.priority} />
      <StageBadge stage={idea.stage} />
    </button>
  );
}

export default function Ideas() {
  const { t } = useTranslation();
  const account = useActiveAccount();
  const allIdeas = usePlannerStore((s) => s.ideas);
  const addIdea = usePlannerStore((s) => s.addIdea);

  const [title, setTitle] = useState("");
  const [hook, setHook] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filters, setFilters] = useState<IdeaFilters>({
    query: "",
    platform: "all",
    priority: "all",
    stage: "all",
    tag: "all",
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const ideas = allIdeas.filter((i) => i.accountId === account.id);
  const platforms = activePlatforms(account);
  const tags = allTags(ideas);

  /* Ignore a filter that no longer applies (other account, deleted tag) */
  const effective: IdeaFilters = {
    ...filters,
    platform:
      filters.platform === "all" || platforms.includes(filters.platform) ? filters.platform : "all",
    tag: filters.tag === "all" || tags.includes(filters.tag) ? filters.tag : "all",
  };
  const visible = filterIdeas(ideas, effective);
  const openIdea = ideas.find((i) => i.id === openId) ?? null;

  const setFilter = <K extends keyof IdeaFilters>(key: K, value: IdeaFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    addIdea(account.id, trimmed, hook.trim());
    setTitle("");
    setHook("");
  };

  const viewToggle = (
    <div className="inline-flex rounded-full bg-surface p-1">
      {(["grid", "list"] as const).map((v) => {
        const label = t(v === "grid" ? "planner.gridView" : "planner.listView");
        return (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            aria-label={label}
            title={label}
            onClick={() => setView(v)}
            className={clsx(
              "rounded-full p-2 transition-colors",
              view === v ? "bg-primary text-white" : "text-ink hover:bg-canvas",
            )}
          >
            {v === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHeader title={t("nav.ideas")} actions={viewToggle} />

      {/* Quick add */}
      <Card className="mb-6">
        <form onSubmit={onAdd} className="flex flex-wrap gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("planner.quickTitle")}
            aria-label={t("planner.quickTitle")}
            className="h-11 min-w-[200px] flex-1 rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
          />
          <input
            value={hook}
            onChange={(e) => setHook(e.target.value)}
            placeholder={t("planner.quickHook")}
            aria-label={t("planner.quickHook")}
            className="h-11 min-w-[200px] flex-[2] rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
          />
          <button
            type="submit"
            className="flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-white hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            {t("planner.addIdea")}
          </button>
        </form>
      </Card>

      {/* Search + filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">{t("planner.searchPlaceholder")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => setFilter("query", e.target.value)}
            placeholder={t("planner.searchPlaceholder")}
            className="h-10 w-full rounded-full bg-surface pr-4 pl-10 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
          />
        </label>
        <FilterSelect
          label={t("planner.fieldPlatforms")}
          value={effective.platform}
          onChange={(v) => setFilter("platform", v as IdeaFilters["platform"])}
          options={[
            { value: "all", label: t("planner.allPlatforms") },
            ...platforms.map((p) => ({ value: p, label: PLATFORM_META[p].name })),
          ]}
        />
        <FilterSelect
          label={t("planner.fieldPriority")}
          value={effective.priority}
          onChange={(v) => setFilter("priority", v as IdeaFilters["priority"])}
          options={[
            { value: "all", label: t("planner.allPriorities") },
            ...PRIORITIES.map((p) => ({ value: p, label: t(`planner.priorities.${p}`) })),
          ]}
        />
        <FilterSelect
          label={t("planner.fieldStage")}
          value={effective.stage}
          onChange={(v) => setFilter("stage", v as IdeaFilters["stage"])}
          options={[
            { value: "all", label: t("planner.allStages") },
            ...STAGES.map((s) => ({ value: s, label: t(`planner.stages.${s}`) })),
          ]}
        />
        {tags.length > 0 && (
          <FilterSelect
            label={t("planner.fieldTags")}
            value={effective.tag}
            onChange={(v) => setFilter("tag", v)}
            options={[
              { value: "all", label: t("planner.allTags") },
              ...tags.map((tag) => ({ value: tag, label: `#${tag}` })),
            ]}
          />
        )}
      </div>

      {ideas.length === 0 ? (
        <Card>
          <p className="text-muted">{t("planner.noIdeas")}</p>
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <p className="text-muted">{t("planner.noMatches")}</p>
        </Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-6">
          {visible.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} onOpen={() => setOpenId(idea.id)} />
          ))}
        </div>
      ) : (
        <Card className="p-4">
          {visible.map((idea) => (
            <IdeaRow key={idea.id} idea={idea} onOpen={() => setOpenId(idea.id)} />
          ))}
        </Card>
      )}

      <IdeaPanel idea={openIdea} onClose={() => setOpenId(null)} />
    </>
  );
}
