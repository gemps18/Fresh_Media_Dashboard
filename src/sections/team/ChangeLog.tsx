import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import FilterChips from "@/components/ui/FilterChips";
import PageHeader from "@/components/ui/PageHeader";
import ChangeRow from "./ChangeRow";
import { useAuthStore } from "@/store/useAuthStore";
import { useSyncStore } from "@/store/useSyncStore";
import { useTaskStore } from "@/store/useTaskStore";
import {
  CHANGE_TYPES,
  fetchChanges,
  type Change,
  type ChangeFilters,
  type ChangePage,
} from "@/lib/changes";
import { addDays, toISO, todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";

const STEP = 50;
const POLL_DELAY = 30_000;

/* The log, kept up to date while the page is open and visible */
function useChanges(filters: ChangeFilters, limit: number) {
  const { person, type } = filters;
  const saved = useSyncStore((s) => s.status === "saved"); // reload once your own edits are in
  const [round, setRound] = useState(0);
  const [page, setPage] = useState<ChangePage | null>(null);
  const [shown, setShown] = useState(""); // the request the page on screen answers
  const request = `${person}|${type}|${limit}`;

  useEffect(() => {
    let cancelled = false;
    void fetchChanges({ person, type }, limit).then((next) => {
      if (cancelled) return;
      /* A failed check in the background keeps what is already on screen */
      setPage((prev) => (next.kind === "error" && prev?.kind === "ok" ? prev : next));
      setShown(request);
    });
    return () => {
      cancelled = true;
    };
  }, [person, type, limit, request, saved, round]);

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setRound((n) => n + 1);
    };
    const timer = window.setInterval(refresh, POLL_DELAY);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return { page, loading: shown !== request, retry: () => setRound((n) => n + 1) };
}

/* Newest first already, so each day is one run of consecutive changes */
function byDay(changes: Change[]) {
  const days: Array<{ day: string; list: Change[] }> = [];
  for (const change of changes) {
    const day = toISO(new Date(change.at));
    const last = days.at(-1);
    if (last?.day === day) last.list.push(change);
    else days.push({ day, list: [change] });
  }
  return days;
}

/* Like the other team pages, this one covers every client and ignores the account switcher */
export default function ChangeLog() {
  const { t } = useTranslation();
  const { date } = useFormat();
  const me = useAuthStore((s) => s.session?.user.id);
  const members = useTaskStore((s) => s.members);
  const [filters, setFilters] = useState<ChangeFilters>({ person: "all", type: "all" });
  const [limit, setLimit] = useState(STEP);
  const { page, loading, retry } = useChanges(filters, limit);

  const header = <PageHeader title={t("nav.changes")} context={t("tasks.allClients")} />;

  if (page?.kind === "missing") {
    return (
      <>
        {header}
        <Card>
          <h2 className="font-semibold">{t("changes.setupTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("changes.setupHint")}</p>
        </Card>
      </>
    );
  }

  const change = (patch: Partial<ChangeFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(STEP);
  };
  const today = todayISO();
  const dayName = (day: string) => {
    if (day === today) return t("tasks.today");
    if (day === addDays(today, -1)) return t("changes.yesterday");
    return date(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };
  const button = "rounded-full px-5 py-2 text-sm font-medium disabled:opacity-40";

  return (
    <>
      {header}

      <div className="mb-6 space-y-3">
        <FilterChips
          label={t("changes.person")}
          chips={[
            { value: "all", label: t("tasks.everyone") },
            ...members.map((m) => ({
              value: m.id,
              label: m.id === me ? t("tasks.you", { name: m.name }) : m.name,
            })),
          ]}
          value={filters.person}
          onChange={(person) => change({ person })}
        />
        <FilterChips
          label={t("changes.area")}
          chips={(["all", ...CHANGE_TYPES] as const).map((type) => ({
            value: type,
            label: t(`changes.types.${type}`),
          }))}
          value={filters.type}
          onChange={(type) => change({ type: type as ChangeFilters["type"] })}
        />
      </div>

      {page === null && (
        <p role="status" className="text-muted">
          {t("changes.loading")}
        </p>
      )}

      {page?.kind === "error" && (
        <Card>
          <p role="alert" className="mb-4">
            {t("changes.loadError")}
          </p>
          <button
            type="button"
            onClick={retry}
            className={`${button} bg-primary text-white hover:brightness-110`}
          >
            {t("common.retry")}
          </button>
        </Card>
      )}

      {page?.kind === "ok" && (
        <div aria-busy={loading} className={loading ? "opacity-60" : undefined}>
          {page.changes.length === 0 ? (
            <Card>
              <p className="text-muted">
                {t(
                  filters.person === "all" && filters.type === "all"
                    ? "changes.none"
                    : "changes.noMatches",
                )}
              </p>
            </Card>
          ) : (
            <div className="space-y-6">
              {byDay(page.changes).map(({ day, list }) => (
                <section key={day}>
                  <h2 className="mb-2 px-2 text-sm font-semibold first-letter:uppercase">
                    {dayName(day)}
                  </h2>
                  <Card className="p-4">
                    <ul>
                      {list.map((x) => (
                        <ChangeRow key={x.id} change={x} />
                      ))}
                    </ul>
                  </Card>
                </section>
              ))}
              {page.more && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setLimit((n) => n + STEP)}
                  className={`${button} bg-surface hover:bg-surface/70`}
                >
                  {t("changes.older")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
