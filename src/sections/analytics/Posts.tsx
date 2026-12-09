import { useState } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import MetricLabel, { type Metric } from "@/components/ui/MetricLabel";
import PostAudit from "./PostAudit";
import { useActiveAccount } from "@/store/useAccountStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms, allPosts, type PostWithPlatform } from "@/lib/stats";
import type { Platform } from "@/types";
import { useUiStore } from "@/store/useUiStore";
import EmptyStats from "@/components/ui/EmptyStats";

type SortKey = "date" | "views";
interface Sort {
  key: SortKey;
  dir: "asc" | "desc";
}

const PAGE = 25;

function SortableTh({
  metric,
  sortKey,
  sort,
  onSort,
  align,
}: {
  metric: Metric;
  sortKey: SortKey;
  sort: Sort;
  onSort: (key: SortKey) => void;
  align: "left" | "right";
}) {
  const active = sort.key === sortKey;
  return (
    <th
      aria-sort={active ? (sort.dir === "desc" ? "descending" : "ascending") : "none"}
      className={clsx("pb-3 font-medium", align === "right" && "text-right")}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={clsx(
          "inline-flex items-center gap-1 rounded hover:text-ink [&_*]:cursor-pointer",
          active && "text-ink",
        )}
      >
        <MetricLabel metric={metric} />
        {active ? (
          sort.dir === "desc" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" />
        )}
      </button>
    </th>
  );
}

export default function Posts() {
  const { t } = useTranslation();
  const { num, date } = useFormat();
  const account = useActiveAccount();
  
  const query = useUiStore((s) => s.postsQuery);
  const setQuery = useUiStore((s) => s.setPostsQuery);
  const [filter, setFilter] = useState<"all" | Platform>("all");
  const [sort, setSort] = useState<Sort>({ key: "date", dir: "desc" });
  const [limit, setLimit] = useState(PAGE);
  const [auditing, setAuditing] = useState<PostWithPlatform | null>(null);

  const platforms = activePlatforms(account);
  const platformFilter = filter === "all" || platforms.includes(filter) ? filter : "all";
  const everything = allPosts(account);

  const asOf = (
    <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white">
      {t("overview.dataAsOf", { date: date(account.dataAsOf) })}
    </span>
  );

  if (everything.length === 0) {
    return (
      <>
        <PageHeader title={t("nav.posts")} actions={asOf} />
        <EmptyStats message={t("posts.noData")} />
      </>
    );
  }

  const q = query.trim().toLowerCase();
  const rows = everything
    .filter((p) => (platformFilter === "all" || p.platform === platformFilter))
    .filter((p) => !q || p.caption.toLowerCase().includes(q))
    .sort((a, b) => {
      const diff =
        sort.key === "date"
          ? a.date.localeCompare(b.date) || a.views - b.views
          : a.views - b.views || a.date.localeCompare(b.date);
      return sort.dir === "desc" ? -diff : diff;
    });

  const visible = rows.slice(0, limit);
  const showShares = everything.some((p) => p.shares !== undefined);

  const onSort = (key: SortKey) => {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" },
    );
    setLimit(PAGE);
  };

  const chip = (active: boolean) =>
    clsx(
      "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
      active ? "bg-primary text-white" : "bg-surface text-ink hover:bg-surface/70",
    );

  return (
    <>
      <PageHeader title={t("nav.posts")} actions={asOf} />

      {/* Search + platform filter */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">{t("posts.searchPlaceholder")}</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={t("posts.searchPlaceholder")}
            className="h-10 w-full rounded-full bg-surface pl-10 pr-4 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setLimit(PAGE);
            }}
            aria-pressed={platformFilter === "all"}
            className={chip(platformFilter === "all")}
          >
            {t("posts.all")}
          </button>
          {platforms.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setFilter(p);
                setLimit(PAGE);
              }}
              aria-pressed={platformFilter === p}
              className={chip(platformFilter === p)}
            >
              <span
                className="h-2.5 w-2.5 rounded-full ring-2 ring-white/70"
                style={{ backgroundColor: PLATFORM_META[p].color }}
              />
              {PLATFORM_META[p].name}
            </button>
          ))}
        </div>
      </div>

      <Card>
        {rows.length === 0 ? (
          <p className="text-muted">{t("posts.noResults")}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-canvas text-left text-xs text-muted">
                    <th className="pb-3 font-medium">{t("posts.colPost")}</th>
                    <SortableTh metric="date" sortKey="date" sort={sort} onSort={onSort} align="left" />
                    <SortableTh metric="views" sortKey="views" sort={sort} onSort={onSort} align="right" />
                    <th className="pb-3 text-right font-medium"><MetricLabel metric="likes" /></th>
                    <th className="pb-3 text-right font-medium"><MetricLabel metric="comments" /></th>
                    {showShares && (
                      <>
                        <th className="pb-3 text-right font-medium"><MetricLabel metric="shares" /></th>
                        <th className="pb-3 text-right font-medium"><MetricLabel metric="saves" /></th>
                      </>
                    )}
                    <th className="pb-3">
                      <span className="sr-only">{t("posts.audit")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((post) => (
                    <tr key={post.id} className="border-b border-canvas/60 last:border-0 hover:bg-canvas/50">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <span
                            title={PLATFORM_META[post.platform].name}
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: PLATFORM_META[post.platform].color }}
                          />
                          <span className="max-w-[260px] truncate">{post.caption}</span>
                          {post.type && (
                            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">
                              {post.type}
                            </span>
                          )}
                          {post.url !== "#" && (
                            <a href={post.url} target="_blank" rel="noreferrer" className="text-muted hover:text-primary">
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 text-muted">{date(post.date)}</td>
                      <td className="py-3 text-right font-medium">{num(post.views)}</td>
                      <td className="py-3 text-right">{num(post.likes)}</td>
                      <td className="py-3 text-right">{num(post.comments)}</td>
                      {showShares && (
                        <>
                          <td className="py-3 text-right">{post.shares !== undefined ? num(post.shares) : "–"}</td>
                          <td className="py-3 text-right">{post.saves !== undefined ? num(post.saves) : "–"}</td>
                        </>
                      )}
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setAuditing(post)}
                          className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary hover:brightness-95"
                        >
                          {t("posts.audit")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
              <span>{t("posts.showing", { shown: visible.length, total: rows.length })}</span>
              {visible.length < rows.length && (
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + PAGE)}
                  className="rounded-full bg-canvas px-4 py-1.5 font-medium text-ink hover:brightness-95"
                >
                  {t("posts.showMore")}
                </button>
              )}
            </div>
          </>
        )}
      </Card>

      <PostAudit
        post={auditing}
        peers={auditing ? account.posts[auditing.platform] : []}
        onClose={() => setAuditing(null)}
      />
    </>
  );
}