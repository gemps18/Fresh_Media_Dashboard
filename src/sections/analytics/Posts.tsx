import { useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import MetricLabel from "@/components/ui/MetricLabel";
import PostAudit from "./PostAudit";
import { useActiveAccount } from "@/store/useAccountStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms, allPosts, type PostWithPlatform } from "@/lib/stats";
import type { Platform } from "@/types";
import { useUiStore } from "@/store/useUiStore";
import EmptyStats from "@/components/ui/EmptyStats";
import DataTable from "@/components/ui/DataTable";
import PostTitle from "@/components/ui/PostTitle";

type SortKey = "date" | "views";
interface Sort {
  key: SortKey;
  dir: "asc" | "desc";
}

const PAGE = 25;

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
    .filter((p) => platformFilter === "all" || p.platform === platformFilter)
    .filter((p) => !q || p.caption.toLowerCase().includes(q))
    .sort((a, b) => {
      const av = a.views ?? -1; // posts without views sort last when sorting by views
      const bv = b.views ?? -1;
      const diff =
        sort.key === "date"
          ? a.date.localeCompare(b.date) || av - bv
          : av - bv || a.date.localeCompare(b.date);
      return sort.dir === "desc" ? -diff : diff;
    });

  const visible = rows.slice(0, limit);
  const showShares = everything.some((p) => p.shares !== undefined);

  const onSort = (key: string) => {
    const next: SortKey | null = key === "date" || key === "views" ? key : null;
    if (!next) return;
    setSort((s) =>
      s.key === next
        ? { key: next, dir: s.dir === "desc" ? "asc" : "desc" }
        : { key: next, dir: "desc" },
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
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={t("posts.searchPlaceholder")}
            className="h-10 w-full rounded-full bg-surface pr-4 pl-10 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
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
            <DataTable
              caption={t("nav.posts")}
              rows={visible}
              rowKey={(p) => p.id}
              minWidth={680}
              sort={sort}
              onSort={onSort}
              columns={[
                {
                  key: "post",
                  header: t("posts.colPost"),
                  cell: (p) => <PostTitle post={p} platform={p.platform} />,
                },
                {
                  key: "date",
                  header: <MetricLabel metric="date" />,
                  sortable: true,
                  cell: (p) => date(p.date),
                  className: "text-muted whitespace-nowrap",
                },
                {
                  key: "views",
                  header: <MetricLabel metric="views" />,
                  sortable: true,
                  align: "right",
                  cell: (p) => (p.views !== undefined ? num(p.views) : "–"),
                  className: "font-medium",
                },
                {
                  key: "likes",
                  header: <MetricLabel metric="likes" />,
                  align: "right",
                  cell: (p) => num(p.likes),
                },
                {
                  key: "comments",
                  header: <MetricLabel metric="comments" />,
                  align: "right",
                  cell: (p) => num(p.comments),
                },
                ...(showShares
                  ? [
                      {
                        key: "shares",
                        header: <MetricLabel metric="shares" />,
                        align: "right" as const,
                        cell: (p: PostWithPlatform) =>
                          p.shares !== undefined ? num(p.shares) : "–",
                      },
                      {
                        key: "saves",
                        header: <MetricLabel metric="saves" />,
                        align: "right" as const,
                        cell: (p: PostWithPlatform) => (p.saves !== undefined ? num(p.saves) : "–"),
                      },
                    ]
                  : []),
                {
                  key: "audit",
                  header: <span className="sr-only">{t("posts.audit")}</span>,
                  align: "right",
                  cell: (p) => (
                    <button
                      type="button"
                      onClick={() => setAuditing(p)}
                      className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary hover:brightness-95"
                    >
                      {t("posts.audit")}
                    </button>
                  ),
                },
              ]}
            />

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
