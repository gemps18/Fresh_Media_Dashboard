import { ExternalLink, Eye, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import Gauge from "@/components/ui/Gauge";
import LineChartCard from "@/components/ui/charts/LineChartCard";
import BarChartCard from "@/components/ui/charts/BarChartCard";
import { useActiveAccount } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import {
  activePlatforms, allPosts, avgViewsByWeekday,
  postsInLastDays, topPosts, viewsByWeek, viewsInLastDays,
} from "@/lib/stats";
import MetricLabel from "@/components/ui/MetricLabel";
import EmptyStats from "@/components/ui/EmptyStats";

export default function Overview() {
  const { t } = useTranslation();
  const { locale, compact, num, date } = useFormat();
  const account = useActiveAccount();
  const note = usePlannerStore((s) => s.notes[account.id] ?? "");
  const setNote = usePlannerStore((s) => s.setNote);

  const platforms = activePlatforms(account);

  const asOf = (
    <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white">
      {t("overview.dataAsOf", { date: date(account.dataAsOf) })}
    </span>
  );

  if (allPosts(account).length === 0) {
    return (
      <>
        <PageHeader title={t("nav.overview")} actions={asOf} />
        <EmptyStats message={t("overview.noData")} />
      </>
    );
  }

  /* Views by week: one row per week, one column per platform */
  const weekRows = viewsByWeek(account).map((w) => {
    const row: Record<string, string | number> = {
      label: date(w.start, { day: "numeric", month: "short" }),
    };
    for (const p of platforms) row[p] = w.views[p];
    return row;
  });
  const series = platforms.map((p) => ({
    key: p,
    label: PLATFORM_META[p].name,
    color: PLATFORM_META[p].color,
  }));

  /* Best day to post: Monday first */
  const weekdayAvg = avgViewsByWeekday(account);
  const dayFormatter = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const dayRows = weekdayAvg.map((avg, i) => ({
    day: dayFormatter.format(new Date(2024, 0, 1 + i)), // 1 Jan 2024 was a Monday
    avg,
  }));
  const maxAvg = Math.max(...weekdayAvg);
  const bestIndex = maxAvg > 0 ? weekdayAvg.indexOf(maxAvg) : -1;

  /* Posting consistency */
  const goal = account.postsPerWeekGoal;
  const postsThisWeek = postsInLastDays(account, 7);

  const top = topPosts(account, 5);

  return (
    <>
      <PageHeader title={t("nav.overview")} actions={asOf} />

      {/* Follower cards */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6">
        {platforms.map((p) => (
          <StatCard
            key={p}
            icon={<Users className="h-7 w-7" />}
            value={compact(account.followers[p] ?? 0)}
            label={t("overview.followers", { platform: PLATFORM_META[p].name })}
            color={PLATFORM_META[p].color}
          />
        ))}
        <StatCard
          icon={<Eye className="h-7 w-7" />}
          value={compact(viewsInLastDays(account, 30))}
          label={t("overview.totalViews")}
          color="var(--primary)"
        />
      </div>

      {/* Views by week + consistency */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <LineChartCard
          className="lg:col-span-2"
          title={t("overview.viewsByWeek")}
          data={weekRows}
          xKey="label"
          series={series}
          formatValue={compact}
        />
        <Card>
          <h3 className="mb-4 text-xl font-semibold">{t("overview.consistency")}</h3>
          <Gauge
            percent={goal > 0 ? (postsThisWeek / goal) * 100 : 0}
            center={`${postsThisWeek}/${goal}`}
            caption={t("overview.postsThisWeek")}
          />
          <p className="mt-4 text-center text-sm text-muted">
            {t("overview.goalLine", { goal })}
          </p>
        </Card>
      </div>

      {/* Best day + top posts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <BarChartCard
          title={t("overview.bestDay")}
          subtitle={t("overview.bestDayHint")}
          data={dayRows}
          xKey="day"
          yKey="avg"
          label={t("metrics.views")}
          highlightIndex={bestIndex}
          formatValue={compact}
        />
        <Card className="lg:col-span-2">
          <h3 className="mb-4 text-xl font-semibold">{t("overview.topPosts")}</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-canvas text-left text-xs text-muted">
                  <th className="pb-3 font-medium">{t("overview.colPost")}</th>
                  <th className="pb-3 font-medium"><MetricLabel metric="date" /></th>
                  <th className="pb-3 text-right font-medium"><MetricLabel metric="views" /></th>
                  <th className="pb-3 text-right font-medium"><MetricLabel metric="likes" /></th>
                </tr>
              </thead>
              <tbody>
                {top.map((post) => (
                  <tr key={post.id} className="border-b border-canvas/60 last:border-0 hover:bg-canvas/50">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <span
                          title={PLATFORM_META[post.platform].name}
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: PLATFORM_META[post.platform].color }}
                        />
                        <span className="max-w-[240px] truncate">{post.caption}</span>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Notes (saved per account) */}
      <Card className="mt-6">
        <h3 className="mb-3 text-xl font-semibold">{t("overview.notes")}</h3>
        <textarea
          value={note}
          onChange={(e) => setNote(account.id, e.target.value)}
          placeholder={t("overview.notesPlaceholder")}
          rows={4}
          className="w-full resize-y rounded-xl bg-canvas p-4 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
        />
      </Card>
    </>
  );
}