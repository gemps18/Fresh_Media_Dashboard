import { useState } from "react";
import clsx from "clsx";
import { CalendarDays, Columns3, ExternalLink, List } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import IdeaPanel from "./IdeaPanel";
import CalendarMonth from "./CalendarMonth";
import CalendarBoard from "./CalendarBoard";
import CalendarList from "./CalendarList";
import { useActiveAccount } from "@/store/useAccountStore";
import { useAccountIdeas } from "@/store/usePlannerStore";
import { STAGES, STAGE_COLOR } from "@/lib/planner";
import type { Stage } from "@/types";

type View = "month" | "board" | "list";

const VIEWS = [
  { id: "month", icon: CalendarDays },
  { id: "board", icon: Columns3 },
  { id: "list", icon: List },
] as const;

export default function Calendar() {
  const { t } = useTranslation();
  const account = useActiveAccount();
  const ideas = useAccountIdeas();

  const [view, setView] = useState<View>("month");
  const [stage, setStage] = useState<"all" | Stage>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const visible = stage === "all" ? ideas : ideas.filter((i) => i.stage === stage);
  const openIdea = ideas.find((i) => i.id === openId) ?? null;
  const columns = stage === "all" ? STAGES : [stage];

  const notion = account.notionUrl?.startsWith("https://") ? account.notionUrl : undefined;

  const actions = (
    <div className="flex flex-wrap items-center gap-3">
      {notion && (
        <a
          href={notion}
          target="_blank"
          rel="noreferrer noopener"
          className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-sm font-medium hover:brightness-95"
        >
          <ExternalLink className="h-4 w-4" />
          {t("calendar.openNotion")}
        </a>
      )}
      <div
        role="group"
        aria-label={t("calendar.views")}
        className="inline-flex rounded-full bg-surface p-1"
      >
        {VIEWS.map(({ id, icon: Icon }) => {
          const label = t(`calendar.${id}`);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              aria-label={label}
              title={label}
              onClick={() => setView(id)}
              className={clsx(
                "rounded-full p-2 transition-colors",
                view === id ? "bg-primary text-white" : "text-ink hover:bg-canvas",
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>
    </div>
  );

  const chip = (active: boolean) =>
    clsx(
      "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
      active ? "bg-primary text-white" : "bg-surface text-ink hover:bg-surface/70",
    );

  return (
    <>
      <PageHeader title={t("nav.calendar")} actions={actions} />

      {/* Count per stage, also a filter */}
      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={stage === "all"}
          onClick={() => setStage("all")}
          className={chip(stage === "all")}
        >
          {t("calendar.all")}
          <span className="opacity-70">{ideas.length}</span>
        </button>
        {STAGES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={stage === s}
            onClick={() => setStage(s)}
            className={chip(stage === s)}
          >
            <span
              className="h-2.5 w-2.5 rounded-full ring-2 ring-white/70"
              style={{ backgroundColor: STAGE_COLOR[s] }}
            />
            {t(`planner.stages.${s}`)}
            <span className="opacity-70">{ideas.filter((i) => i.stage === s).length}</span>
          </button>
        ))}
      </div>

      {ideas.length === 0 ? (
        <Card>
          <p className="text-muted">{t("calendar.noIdeas")}</p>
        </Card>
      ) : view === "month" ? (
        <CalendarMonth ideas={visible} onOpen={setOpenId} />
      ) : view === "board" ? (
        <CalendarBoard ideas={visible} columns={columns} onOpen={setOpenId} />
      ) : visible.length === 0 ? (
        <Card>
          <p className="text-muted">{t("calendar.noMatches")}</p>
        </Card>
      ) : (
        <CalendarList ideas={visible} onOpen={setOpenId} />
      )}

      {!notion && <p className="mt-6 text-xs text-muted">{t("calendar.notionHint")}</p>}

      <IdeaPanel idea={openIdea} onClose={() => setOpenId(null)} />
    </>
  );
}
