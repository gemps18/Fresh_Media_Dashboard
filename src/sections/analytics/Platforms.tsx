import { useState } from "react";
import clsx from "clsx";
import { ExternalLink, Eye, Film, Heart, TrendingDown, TrendingUp, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import { useActiveAccount } from "@/store/useAccountStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import { activePlatforms } from "@/lib/stats";
import { engagementRate, mean, platformInsights, type Insight } from "@/lib/insights";
import type { Platform } from "@/types";
import MetricLabel from "@/components/ui/MetricLabel";
import EmptyStats from "@/components/ui/EmptyStats";

function InsightCard({
  title,
  icon,
  color,
  items,
  emptyText,
}: {
  title: string;
  icon: ReactNode;
  color: string;
  items: Insight[];
  emptyText: string;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <div className="mb-4 flex items-center gap-3">
        <span
          className="grid h-10 w-10 place-items-center rounded-xl"
          style={{ color, backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)` }}
        >
          {icon}
        </span>
        <h3 className="text-xl font-semibold">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.key}
              className="rounded-xl border-l-4 bg-canvas px-4 py-3 text-sm leading-relaxed"
              style={{ borderLeftColor: color }}
            >
              {t(`platforms.insights.${item.key}`, item.params)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Platforms() {
  const { t } = useTranslation();
  const { locale, num, compact, dec, date } = useFormat();
  const account = useActiveAccount();
  const [selected, setSelected] = useState<Platform | null>(null);

  const platforms = activePlatforms(account);
  /* Start on the first platform that has posts; fall back if the chosen one disappears */
  const platform =
    selected && platforms.includes(selected)
      ? selected
      : (platforms.find((p) => account.posts[p].length > 0) ?? platforms[0]);
  const posts = platform ? account.posts[platform] : [];

  const asOf = (
    <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white">
      {t("overview.dataAsOf", { date: date(account.dataAsOf) })}
    </span>
  );

  const tabs = (
    <div role="tablist" aria-label={t("nav.platforms")} className="mb-6 flex flex-wrap gap-2">
      {platforms.map((p) => {
        const active = p === platform;
        return (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setSelected(p)}
            className={clsx(
              "flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-white" : "bg-surface text-ink hover:bg-surface/70",
            )}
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
  );

  if (!platform || posts.length === 0) {
    return (
      <>
        <PageHeader title={t("nav.platforms")} actions={asOf} />
        {platforms.length > 0 && tabs}
        <EmptyStats message={t("platforms.noData")} />
      </>
    );
  }

  const dayFormatter = new Intl.DateTimeFormat(locale, { weekday: "long" });
  const { working, notWorking } = platformInsights(posts, {
    num,
    dec,
    day: (i) => dayFormatter.format(new Date(2024, 0, 1 + i)), // 1 Jan 2024 was a Monday
  });

  const avgViews = mean(posts.map((p) => p.views));
  const avgEngagement = mean(posts.map(engagementRate)) * 100;
  const top = [...posts].sort((a, b) => b.views - a.views).slice(0, 10);
  const showShares = posts.some((p) => p.shares !== undefined);
  const color = PLATFORM_META[platform].color;

  return (
    <>
      <PageHeader title={t("nav.platforms")} actions={asOf} />

      {tabs}

      {/* Summary */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-6">
        <StatCard
          icon={<Users className="h-7 w-7" />}
          value={compact(account.followers[platform] ?? 0)}
          label={t(platform === "yt" ? "platforms.subscribers" : "platforms.followers")}
          color={color}
        />
        <StatCard
          icon={<Film className="h-7 w-7" />}
          value={num(posts.length)}
          label={t("platforms.postsAnalysed")}
          color="var(--primary)"
        />
        <StatCard
          icon={<Eye className="h-7 w-7" />}
          value={compact(Math.round(avgViews))}
          label={t("platforms.avgViews")}
          color="var(--warning)"
        />
        <StatCard
          icon={<Heart className="h-7 w-7" />}
          value={`${dec(avgEngagement)}%`}
          label={t("platforms.avgEngagement")}
          color="var(--success)"
        />
      </div>

      {/* What's working / what's not */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <InsightCard
          title={t("platforms.working")}
          icon={<TrendingUp className="h-5 w-5" />}
          color="var(--success)"
          items={working}
          emptyText={t("platforms.notEnough")}
        />
        <InsightCard
          title={t("platforms.notWorking")}
          icon={<TrendingDown className="h-5 w-5" />}
          color="var(--danger)"
          items={notWorking}
          emptyText={t("platforms.notEnough")}
        />
      </div>

      {/* Top posts */}
      <Card className="mt-6">
        <h3 className="mb-4 text-xl font-semibold">{t("platforms.topPosts")}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-canvas text-left text-xs text-muted">
                <th className="pb-3 font-medium">{t("platforms.colPost")}</th>
                <th className="pb-3 font-medium"><MetricLabel metric="date" /></th>
                <th className="pb-3 text-right font-medium"><MetricLabel metric="views" /></th>
                <th className="pb-3 text-right font-medium"><MetricLabel metric="likes" /></th>
                <th className="pb-3 text-right font-medium"><MetricLabel metric="comments" /></th>
                {showShares && (
                  <>
                    <th className="pb-3 text-right font-medium"><MetricLabel metric="shares" /></th>
                    <th className="pb-3 text-right font-medium"><MetricLabel metric="saves" /></th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {top.map((post) => (
                <tr key={post.id} className="border-b border-canvas/60 last:border-0 hover:bg-canvas/50">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}