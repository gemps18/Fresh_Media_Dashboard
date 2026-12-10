import { useState } from "react";
import clsx from "clsx";
import { ExternalLink, Hash, Search, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import HashtagEditor from "./HashtagEditor";
import { useActiveAccount } from "@/store/useAccountStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import { trendData, type TrendDays, type TrendPlatformFilter } from "@/lib/trends";
import type { Platform } from "@/types";

const DAY_OPTIONS: TrendDays[] = [7, 30, 90];
const PLATFORM_OPTIONS: TrendPlatformFilter[] = ["all", "tt", "ig"];

function Dot({ platform }: { platform: Platform }) {
  return (
    <span
      title={PLATFORM_META[platform].name}
      className="h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: PLATFORM_META[platform].color }}
    />
  );
}

export default function TrendingTopics() {
  const { t } = useTranslation();
  const { num, compact, date } = useFormat();
  const account = useActiveAccount();

  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<TrendPlatformFilter>("all");
  const [days, setDays] = useState<TrendDays>(30);
  const [editing, setEditing] = useState(false);

  const { hashtags, topPosts, topCreators } = trendData(account, { query, platform, days });
  const maxViews = Math.max(1, ...hashtags.map((h) => h.views));

  const chip = (active: boolean) =>
    clsx(
      "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
      active ? "bg-primary text-white" : "bg-surface text-ink hover:bg-surface/70",
    );

  const actions = (
    <div className="flex flex-wrap items-center gap-3">
      <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white">
        {t("overview.dataAsOf", { date: date(account.dataAsOf) })}
      </span>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-sm font-medium hover:brightness-95"
      >
        <SlidersHorizontal className="h-4 w-4" />
        {t("trends.manage")}
      </button>
    </div>
  );

  if (account.hashtags.length === 0) {
    return (
      <>
        <PageHeader title={t("nav.trends")} actions={actions} />
        <Card>
          <p className="text-muted">{t("trends.noHashtags")}</p>
        </Card>
        <HashtagEditor open={editing} onClose={() => setEditing(false)} />
      </>
    );
  }

  const emptyMessage = account.hashtags.every((h) => h.paused)
    ? t("trends.noneActive")
    : t("trends.noResults");

  return (
    <>
      <PageHeader title={t("nav.trends")} actions={actions} />

      {/* Search + filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">{t("trends.searchPlaceholder")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("trends.searchPlaceholder")}
            className="h-10 w-full rounded-full bg-surface pr-4 pl-10 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {PLATFORM_OPTIONS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={platform === p}
              onClick={() => setPlatform(p)}
              className={chip(platform === p)}
            >
              {p !== "all" && (
                <span
                  className="h-2.5 w-2.5 rounded-full ring-2 ring-white/70"
                  style={{ backgroundColor: PLATFORM_META[p].color }}
                />
              )}
              {p === "all" ? t("trends.all") : PLATFORM_META[p].name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {DAY_OPTIONS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => setDays(d)}
              className={chip(days === d)}
            >
              {t("trends.lastDays", { count: d })}
            </button>
          ))}
        </div>
      </div>

      {hashtags.length === 0 ? (
        <Card>
          <p className="text-muted">{emptyMessage}</p>
        </Card>
      ) : (
        <>
          {/* One card per hashtag */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-6">
            {hashtags.map((h) => (
              <Card key={h.tag}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="flex min-w-0 items-center gap-1 text-lg font-semibold">
                    <Hash className="h-4 w-4 shrink-0 text-muted" />
                    <span className="truncate">{h.tag}</span>
                  </h3>
                  <div className="flex gap-1.5 pt-2">
                    {h.platforms.map((p) => (
                      <Dot key={p} platform={p} />
                    ))}
                  </div>
                </div>

                {h.postCount === 0 ? (
                  <p className="mt-4 text-sm text-muted">
                    {h.hasAnyPosts ? t("trends.noPostsPeriod") : t("trends.noPostsYet")}
                  </p>
                ) : (
                  <>
                    <p className="mt-3 text-3xl font-semibold">{compact(h.views)}</p>
                    <p className="text-sm text-muted">
                      {t("trends.totalViews")} · {t("trends.postsCount", { count: h.postCount })}
                    </p>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(4, (h.views / maxViews) * 100)}%` }}
                      />
                    </div>
                  </>
                )}
              </Card>
            ))}
          </div>

          {/* Top posts + top creators */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-2 text-xl font-semibold">{t("trends.topPosts")}</h3>
              <ul>
                {topPosts.map((p, i) => (
                  <li
                    key={`${p.tag}-${p.creator}-${p.date}-${i}`}
                    className="flex items-center gap-3 border-b border-canvas/60 py-3 last:border-0"
                  >
                    <span className="w-5 text-sm text-muted">{i + 1}</span>
                    <Dot platform={p.platform} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.creator}</p>
                      <p className="truncate text-xs text-muted">
                        #{p.tag} · {date(p.date)}
                      </p>
                    </div>
                    <span className="text-sm font-medium">{compact(p.views)}</span>
                    {p.url !== "#" && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-muted hover:text-primary"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h3 className="mb-2 text-xl font-semibold">{t("trends.topCreators")}</h3>
              <ul>
                {topCreators.map((c, i) => (
                  <li
                    key={`${c.creator}-${c.platform}`}
                    className="flex items-center gap-3 border-b border-canvas/60 py-3 last:border-0"
                  >
                    <span className="w-5 text-sm text-muted">{i + 1}</span>
                    <Dot platform={c.platform} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c.creator}</p>
                      <p className="truncate text-xs text-muted">
                        {t("trends.postsCount", { count: c.postCount })}
                      </p>
                    </div>
                    <span className="text-sm font-medium" title={num(c.views)}>
                      {compact(c.views)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}

      <HashtagEditor open={editing} onClose={() => setEditing(false)} />
    </>
  );
}
