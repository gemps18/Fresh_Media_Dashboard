import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import DataTable from "@/components/ui/DataTable";
import { useFormat } from "@/lib/format";
import { applyTikTok, planTikTok, type TtIssueCode, type TtParsed } from "@/lib/tiktokImport";
import { useAccountStore } from "@/store/useAccountStore";

const ISSUE_ORDER: TtIssueCode[] = [
  "badDate",
  "futureDate",
  "duplicate",
  "hashtag",
  "unrecognized",
];

/* The preview and confirm step for TikTok scraper files (Settings → Import scraper results) */
export default function TikTokPreview({
  parsed,
  onDone,
  onCancel,
}: {
  parsed: TtParsed;
  onDone: (accounts: number) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { num, compact, date } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const [includeAds, setIncludeAds] = useState(false);

  const plans = useMemo(
    () => planTikTok(parsed, accounts, includeAds),
    [parsed, accounts, includeAds],
  );
  const issues = ISSUE_ORDER.filter((code) => (parsed.issues[code] ?? 0) > 0);

  return (
    <div className="mt-5 rounded-xl bg-canvas p-4">
      <p className="font-medium">{t("scraper.tiktok.previewTitle")}</p>

      <label className="mt-3 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={includeAds}
          onChange={(e) => setIncludeAds(e.target.checked)}
          className="mt-0.5 h-4 w-4 cursor-pointer accent-primary"
        />
        <span>
          <span className="font-medium">{t("scraper.tiktok.includeAds")}</span>
          <span className="block text-muted">{t("scraper.tiktok.adsHint")}</span>
        </span>
      </label>

      <div className="mt-4">
        <DataTable
          caption={t("scraper.tiktok.previewTitle")}
          rows={plans}
          rowKey={(p) => p.handle}
          minWidth={720}
          columns={[
            {
              key: "handle",
              header: t("scraper.tiktok.colHandle"),
              className: "max-w-[260px]",
              cell: (p) => (
                <div>
                  <p className="font-medium">@{p.handle}</p>
                  {p.account ? (
                    <p className="text-xs text-muted">{p.account.name}</p>
                  ) : (
                    <p className="text-xs text-danger">{t("scraper.tiktok.noMatch")}</p>
                  )}
                </div>
              ),
            },
            {
              key: "followers",
              header: t("scraper.colFollowers"),
              align: "right",
              cell: (p) => (p.followers !== undefined ? num(p.followers) : "–"),
            },
            {
              key: "posts",
              header: t("scraper.tiktok.colVideos"),
              cell: (p) =>
                p.account && p.fresh.length > 0 ? (
                  <div>
                    <p className="font-medium">{num(p.fresh.length)}</p>
                    <p className="text-xs text-muted">
                      {t("scraper.tiktok.breakdown", {
                        videos: p.videos,
                        slideshows: p.slideshows,
                      })}
                    </p>
                  </div>
                ) : (
                  "–"
                ),
            },
            {
              key: "changes",
              header: t("scraper.colChanges"),
              className: "text-muted whitespace-nowrap",
              cell: (p) =>
                p.account && p.fresh.length > 0
                  ? t("scraper.changes", { added: p.added, updated: p.updated })
                  : "–",
            },
            {
              key: "period",
              header: t("scraper.colPeriod"),
              className: "text-muted whitespace-nowrap",
              cell: (p) =>
                p.oldest && p.newest
                  ? `${date(p.oldest, { day: "numeric", month: "short" })} – ${date(p.newest)}`
                  : "–",
            },
            {
              key: "ads",
              header: t("scraper.tiktok.colAds"),
              className: "text-muted",
              cell: (p) =>
                p.adCount > 0
                  ? t(includeAds ? "scraper.tiktok.adsIncluded" : "scraper.tiktok.adsLeftOut", {
                      count: p.adCount,
                      views: compact(p.adViews),
                    })
                  : "–",
            },
          ]}
        />
      </div>

      {issues.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-medium">{t("scraper.issuesTitle")}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {issues.map((code) => (
              <li key={code}>
                {code === "hashtag"
                  ? t("scraper.tiktok.hashtagSkipped", { n: parsed.issues.hashtag ?? 0 })
                  : t(`scraper.issues.${code}`, { n: parsed.issues[code] ?? 0 })}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onDone(applyTikTok(plans))}
          disabled={!plans.some((p) => p.willChange)}
          className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
        >
          {t("scraper.confirm")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full bg-surface px-4 py-2 text-sm font-medium"
        >
          {t("scraper.cancel")}
        </button>
      </div>
    </div>
  );
}
