import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { ExternalLink, Music, Plus, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import Badge, { StageBadge } from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import FilterChips, { type Chip } from "@/components/ui/FilterChips";
import FormatOptions from "@/components/ui/FormatOptions";
import PageHeader from "@/components/ui/PageHeader";
import BankPanel from "./BankPanel";
import { useAccountStore, useActiveAccount } from "@/store/useAccountStore";
import { useAuthStore } from "@/store/useAuthStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useTaskStore } from "@/store/useTaskStore";
import { normalizeUrl } from "@/lib/planner";
import type { Idea } from "@/types";

const UNKNOWN = "unknown"; // ideas from before the bank, or from someone whose login was deleted

const input =
  "h-11 w-full rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";
const label = "mb-1.5 block px-2 text-xs font-medium text-muted";

function AddIdea({
  client,
  onAdded,
}: {
  client: string; // the client filter in use, which the form starts from
  onAdded: (client: string) => void;
}) {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const active = useActiveAccount();
  const addIdea = usePlannerStore((s) => s.addIdea);

  const [title, setTitle] = useState("");
  const [format, setFormat] = useState("");
  const [sound, setSound] = useState("");
  const [url, setUrl] = useState("");
  const [why, setWhy] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [urlError, setUrlError] = useState(false);

  const wanted = picked ?? (client === "all" ? active.id : client);
  const accountId = accounts.some((a) => a.id === wanted) ? wanted : active.id;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const referenceUrl = normalizeUrl(url);
    if (url.trim() && !referenceUrl) {
      setUrlError(true);
      return;
    }
    addIdea(accountId, trimmed, "", {
      format: format.trim(),
      sound: sound.trim(),
      referenceUrl,
      why: why.trim(),
    });
    onAdded(accountId);
    setTitle("");
    setFormat("");
    setSound("");
    setUrl("");
    setWhy("");
    setPicked(null);
  };

  return (
    <Card className="mb-6">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-[2]">
          <label htmlFor="new-idea-title" className={label}>
            {t("planner.pickIdea")}
          </label>
          <input
            id="new-idea-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("planner.quickTitle")}
            className={input}
          />
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-idea-client" className={label}>
            {t("tasks.fieldClient")}
          </label>
          <select
            id="new-idea-client"
            value={accountId}
            onChange={(e) => setPicked(e.target.value)}
            className={clsx(input, "cursor-pointer")}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-idea-format" className={label}>
            {t("bank.format")}
          </label>
          <input
            id="new-idea-format"
            list="new-idea-formats"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            placeholder={t("bank.formatPlaceholder")}
            className={input}
          />
          <FormatOptions id="new-idea-formats" />
        </div>
        <div className="basis-full" />
        <div className="min-w-[160px] flex-1">
          <label htmlFor="new-idea-sound" className={label}>
            {t("bank.sound")}
          </label>
          <input
            id="new-idea-sound"
            value={sound}
            onChange={(e) => setSound(e.target.value)}
            placeholder={t("bank.soundPlaceholder")}
            className={input}
          />
        </div>
        <div className="min-w-[160px] flex-1">
          <label htmlFor="new-idea-reference" className={label}>
            {t("bank.reference")}
          </label>
          <input
            id="new-idea-reference"
            inputMode="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setUrlError(false);
            }}
            aria-invalid={urlError}
            placeholder={t("bank.referencePlaceholder")}
            className={input}
          />
        </div>
        <div className="min-w-[220px] flex-[2]">
          <label htmlFor="new-idea-why" className={label}>
            {t("bank.why")}
          </label>
          <input
            id="new-idea-why"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder={t("bank.whyPlaceholder")}
            className={input}
          />
        </div>
        <button
          type="submit"
          className="flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-white hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          {t("bank.add")}
        </button>
      </form>
      {urlError && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {t("research.invalidUrl")}
        </p>
      )}
    </Card>
  );
}

function BankRow({
  idea,
  client,
  author,
  onOpen,
}: {
  idea: Idea;
  client: string;
  author: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const title = idea.title || t("planner.untitled");
  return (
    <li className="flex items-center gap-2 border-b border-canvas px-2 py-3 last:border-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 text-left hover:text-primary"
      >
        <span className="min-w-[180px] flex-1">
          <span className="block font-medium break-words">{title}</span>
          {idea.why && <span className="line-clamp-2 block text-sm text-muted">{idea.why}</span>}
          {idea.sound && (
            <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <Music className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">{idea.sound}</span>
            </span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {idea.stage !== "idea" && <StageBadge stage={idea.stage} />}
          {idea.format && (
            <Badge className="max-w-[200px] bg-canvas text-ink">
              <span className="truncate">{idea.format}</span>
            </Badge>
          )}
          <Badge className="bg-primary-soft text-[#0d4f92]">{client}</Badge>
          <Badge className="bg-canvas text-ink">
            <UserRound className="h-3.5 w-3.5" />
            {author}
          </Badge>
        </span>
      </button>
      {/* Always the same width, so the badges line up with and without a link */}
      <span className="h-8 w-8 shrink-0">
        {idea.referenceUrl && (
          <a
            href={idea.referenceUrl}
            target="_blank"
            rel="noreferrer"
            title={idea.referenceUrl}
            aria-label={t("bank.openReference", { title })}
            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-canvas hover:text-primary"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </span>
    </li>
  );
}

/* The same ideas as the content planner, but for every client at once, like the to-do list */
export default function IdeasBank() {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const me = useAuthStore((s) => s.session?.user.id);
  const members = useTaskStore((s) => s.members);
  const ideas = usePlannerStore((s) => s.ideas);
  const [filters, setFilters] = useState({ person: "all", client: "all", started: false });
  const [openId, setOpenId] = useState<string | null>(null);

  const authorOf = (idea: Idea) => members.find((m) => m.id === idea.createdBy);
  const authorName = (idea: Idea) => authorOf(idea)?.name ?? t("bank.unknown");
  const authorId = (idea: Idea) => authorOf(idea)?.id ?? UNKNOWN;

  /* First by person, then by client: the client counts follow the chosen person */
  const inStatus = ideas.filter((x) => (x.stage !== "idea") === filters.started);
  const countFor = (person: string) => inStatus.filter((x) => authorId(x) === person).length;
  const hasUnknown = ideas.some((x) => authorId(x) === UNKNOWN);
  const person = filters.person === UNKNOWN && !hasUnknown ? "all" : filters.person;
  const forPerson = inStatus.filter((x) => person === "all" || authorId(x) === person);
  const client = accounts.some((a) => a.id === filters.client) ? filters.client : "all";
  const visible = forPerson
    .filter((x) => client === "all" || x.accountId === client)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const people: Chip[] = [
    { value: "all", label: t("tasks.everyone"), count: inStatus.length },
    ...members.map((m) => ({
      value: m.id,
      label: m.id === me ? t("tasks.you", { name: m.name }) : m.name,
      count: countFor(m.id),
    })),
    ...(hasUnknown ? [{ value: UNKNOWN, label: t("bank.unknown"), count: countFor(UNKNOWN) }] : []),
  ];
  const clients: Chip[] = [
    { value: "all", label: t("tasks.allClients"), count: forPerson.length },
    ...accounts.map((a) => ({
      value: a.id,
      label: a.name,
      count: forPerson.filter((x) => x.accountId === a.id).length,
    })),
  ];
  const openIdea = ideas.find((x) => x.id === openId) ?? null;

  return (
    <>
      <PageHeader title={t("nav.bank")} context={t("tasks.allClients")} />

      {/* A new idea must be visible, so a filter that would hide it is cleared */}
      <AddIdea
        client={client}
        onAdded={(accountId) =>
          setFilters((f) => ({
            person: f.person === me ? f.person : "all",
            client: f.client === accountId ? f.client : "all",
            started: false,
          }))
        }
      />

      <div className="mb-6 space-y-3">
        <FilterChips
          label={t("bank.addedBy")}
          chips={people}
          value={person}
          onChange={(value) => setFilters((f) => ({ ...f, person: value }))}
        />
        <FilterChips
          label={t("tasks.fieldClient")}
          chips={clients}
          value={client}
          onChange={(value) => setFilters((f) => ({ ...f, client: value }))}
        />
        <FilterChips
          label={t("tasks.status")}
          chips={[
            {
              value: "new",
              label: t("bank.notStarted"),
              count: ideas.filter((x) => x.stage === "idea").length,
            },
            {
              value: "started",
              label: t("bank.started"),
              count: ideas.filter((x) => x.stage !== "idea").length,
            },
          ]}
          value={filters.started ? "started" : "new"}
          onChange={(value) => setFilters((f) => ({ ...f, started: value === "started" }))}
        />
      </div>

      <Card className="p-4">
        {visible.length === 0 ? (
          <p className="p-2 text-muted">
            {t(ideas.length === 0 ? "bank.empty" : "planner.noMatches")}
          </p>
        ) : (
          <ul>
            {visible.map((idea) => (
              <BankRow
                key={idea.id}
                idea={idea}
                client={accounts.find((a) => a.id === idea.accountId)?.name ?? "–"}
                author={authorName(idea)}
                onOpen={() => setOpenId(idea.id)}
              />
            ))}
          </ul>
        )}
      </Card>

      <BankPanel
        idea={openIdea}
        author={openIdea ? authorName(openIdea) : ""}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}
