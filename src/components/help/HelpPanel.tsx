import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, Compass, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import SidePanel from "@/components/ui/SidePanel";
import { helpGroups, helpTopics, opensPage, type HelpTopic } from "@/config/help";
import { useHelpStore } from "@/store/useHelpStore";
import { useUiStore } from "@/store/useUiStore";

interface HelpItem {
  title: string;
  text: string;
}

/* Lowercase and without accents, so "investigacion" finds "Investigación" */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function useGuide() {
  const { t } = useTranslation();
  return (topic: HelpTopic) => ({
    title: t(topic.labelKey),
    intro: t(`help.topics.${topic.id}.intro`),
    items: t(`help.topics.${topic.id}.items`, { returnObjects: true }) as unknown as HelpItem[],
  });
}

function TopicButton({
  topic,
  detail,
  onOpen,
}: {
  topic: HelpTopic;
  detail?: string; // what matched the search
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const Icon = topic.icon;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-canvas"
      >
        <Icon className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{t(topic.labelKey)}</span>
          {detail && <span className="block text-xs text-muted">{detail}</span>}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </button>
    </li>
  );
}

function TopicList() {
  const { t } = useTranslation();
  const guide = useGuide();
  const showTopic = useHelpStore((s) => s.showTopic);
  const startTour = useHelpStore((s) => s.startTour);
  const [query, setQuery] = useState("");

  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every((word) => plain(text).includes(word));
  const results = helpTopics.flatMap((topic) => {
    const { title, intro, items } = guide(topic);
    const found = items.filter((item) => matches(`${title} ${item.title} ${item.text}`));
    if (found.length === 0 && !matches(`${title} ${intro}`)) return [];
    /* When the title itself matches, every item does, so naming them says nothing */
    const detail = matches(title) ? undefined : found.map((item) => item.title).join(" · ");
    return [{ topic, detail }];
  });

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={startTour}
        className="flex w-full items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-left text-white hover:brightness-110"
      >
        <Compass className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span>
          <span className="block text-sm font-semibold">{t("help.tour")}</span>
          <span className="block text-xs">{t("help.tourHint")}</span>
        </span>
      </button>

      <label className="relative block">
        <span className="sr-only">{t("help.search")}</span>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("help.search")}
          className="h-10 w-full rounded-full bg-canvas pr-4 pl-10 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
        />
      </label>

      {words.length > 0 ? (
        <div role="status">
          {results.length === 0 ? (
            <p className="text-sm text-muted">{t("help.noResults")}</p>
          ) : (
            <ul>
              {results.map(({ topic, detail }) => (
                <TopicButton
                  key={topic.id}
                  topic={topic}
                  detail={detail}
                  onOpen={() => showTopic(topic.id)}
                />
              ))}
            </ul>
          )}
        </div>
      ) : (
        helpGroups.map((group) => (
          <section key={group.id}>
            <h3 className="mb-1 px-2 text-xs font-semibold tracking-wide text-muted uppercase">
              {t(group.labelKey)}
            </h3>
            <ul>
              {group.topics.map((topic) => (
                <TopicButton key={topic.id} topic={topic} onOpen={() => showTopic(topic.id)} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function Guide({ topic }: { topic: HelpTopic }) {
  const { t } = useTranslation();
  const { title, intro, items } = useGuide()(topic);
  const activeSection = useUiStore((s) => s.activeSection);
  const setSection = useUiStore((s) => s.setSection);
  const showTopic = useHelpStore((s) => s.showTopic);
  const closeHelp = useHelpStore((s) => s.closeHelp);
  const Icon = topic.icon;

  return (
    <article>
      <button
        type="button"
        onClick={() => showTopic(null)}
        className="mb-5 flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("help.allTopics")}
      </button>
      <h3 className="flex items-center gap-3 text-lg font-semibold">
        <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed">{intro}</p>
      <dl className="mt-5 space-y-3">
        {items.map((item) => (
          <div key={item.title} className="rounded-2xl bg-canvas px-4 py-3">
            <dt className="text-sm font-semibold">{item.title}</dt>
            <dd className="mt-1 text-sm leading-relaxed">{item.text}</dd>
          </div>
        ))}
      </dl>
      {opensPage(topic) && (topic.section !== activeSection || topic.anchor) && (
        <button
          type="button"
          onClick={() => {
            closeHelp();
            setSection(topic.section);
            const { anchor } = topic;
            if (anchor) {
              window.setTimeout(() => {
                document.getElementById(anchor)?.scrollIntoView({ block: "start" });
              }, 80);
            }
          }}
          className="mt-5 flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110"
        >
          {t("help.open", { page: t(`nav.${topic.section}`) })}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </article>
  );
}

export default function HelpPanel() {
  const { t } = useTranslation();
  const open = useHelpStore((s) => s.panelOpen);
  const topicId = useHelpStore((s) => s.topic);
  const closeHelp = useHelpStore((s) => s.closeHelp);
  const topic = helpTopics.find((x) => x.id === topicId);

  return (
    <SidePanel open={open} onClose={closeHelp} title={t("help.title")}>
      {open && (topic ? <Guide key={topic.id} topic={topic} /> : <TopicList />)}
    </SidePanel>
  );
}
