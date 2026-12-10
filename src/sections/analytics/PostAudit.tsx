import clsx from "clsx";
import { ArrowDown, ArrowUp, ExternalLink, Percent } from "lucide-react";
import { useTranslation } from "react-i18next";
import SidePanel from "@/components/ui/SidePanel";
import MetricLabel, { type Metric } from "@/components/ui/MetricLabel";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import { engagementRate, mean } from "@/lib/insights";
import type { PostWithPlatform } from "@/lib/stats";
import type { Post } from "@/types";

const METRICS = ["views", "likes", "comments", "shares", "saves"] as const;

function Change({ ratio }: { ratio: number }) {
  const { signedPct } = useFormat();
  const up = ratio > 0.005;
  const down = ratio < -0.005;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        up && "bg-success-soft text-success",
        down && "bg-danger-soft text-danger",
        !up && !down && "bg-surface text-muted",
      )}
    >
      {up && <ArrowUp className="h-3 w-3" />}
      {down && <ArrowDown className="h-3 w-3" />}
      {signedPct(ratio)}
    </span>
  );
}

function AuditBody({ post, peers }: { post: PostWithPlatform; peers: Post[] }) {
  const { t } = useTranslation();
  const { num, dec, date, pct } = useFormat();
  const meta = PLATFORM_META[post.platform];

  const rows = METRICS.filter((m) => post[m] !== undefined).map((m) => {
    const values = peers.map((p) => p[m]).filter((v): v is number => v !== undefined);
    const avg = mean(values);
    const value = post[m] as number;
    return { metric: m as Metric, value, avg, ratio: avg > 0 ? value / avg - 1 : 0 };
  });

  const viewsRatio = rows.find((r) => r.metric === "views")?.ratio ?? 0;
  const verdict =
    viewsRatio >= 0.1 ? "verdictAbove" : viewsRatio <= -0.1 ? "verdictBelow" : "verdictInline";

  const rate = engagementRate(post) * 100;
  const avgRate = mean(peers.map(engagementRate)) * 100;
  const rateRatio = avgRate > 0 ? rate / avgRate - 1 : 0;

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
          {meta.name}
          {post.type && (
            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs">{post.type}</span>
          )}
          <span>· {date(post.date)}</span>
        </div>
        <p className="leading-snug font-medium">{post.caption}</p>
        {post.url !== "#" && (
          <a
            href={post.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            <ExternalLink className="h-4 w-4" />
            {t("posts.openPost")}
          </a>
        )}
      </div>

      <p className="rounded-xl bg-canvas px-4 py-3 text-sm leading-relaxed">
        {t(`posts.${verdict}`, { pct: pct(Math.abs(viewsRatio)), platform: meta.name })}
      </p>

      <p className="text-xs text-muted">
        {t("posts.comparedWith", { platform: meta.name, count: peers.length })}
      </p>

      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.metric} className="rounded-xl bg-canvas px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium">
                <MetricLabel metric={r.metric} />
                {t(`metrics.${r.metric}`)}
              </span>
              <Change ratio={r.ratio} />
            </div>
            <div className="mt-2 flex justify-between text-sm">
              <span>
                {t("posts.thisPost")}: <b>{num(r.value)}</b>
              </span>
              <span className="text-muted">
                {t("posts.average")}: {num(Math.round(r.avg))}
              </span>
            </div>
          </li>
        ))}

        <li className="rounded-xl bg-canvas px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Percent className="h-4 w-4" aria-hidden="true" />
              {t("posts.engagement")}
            </span>
            <Change ratio={rateRatio} />
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span>
              {t("posts.thisPost")}: <b>{dec(rate)}%</b>
            </span>
            <span className="text-muted">
              {t("posts.average")}: {dec(avgRate)}%
            </span>
          </div>
        </li>
      </ul>
    </div>
  );
}

export default function PostAudit({
  post,
  peers,
  onClose,
}: {
  post: PostWithPlatform | null;
  peers: Post[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SidePanel open={post !== null} onClose={onClose} title={t("posts.auditTitle")}>
      {post && <AuditBody post={post} peers={peers} />}
    </SidePanel>
  );
}
