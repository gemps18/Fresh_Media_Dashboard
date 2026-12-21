import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import DataTable from "@/components/ui/DataTable";
import { useAccountStore } from "@/store/useAccountStore";
import { useFormat } from "@/lib/format";
import {
  applyInstagram,
  parseInstagramFiles,
  planInstagram,
  type IgIssueCode,
  type IgParsed,
} from "@/lib/instagramImport";
import { isTikTokItem, parseTikTokFiles, type TtParsed } from "@/lib/tiktokImport";
import TikTokPreview from "./TikTokPreview";

const MAX_BYTES = 15 * 1024 * 1024;
const ISSUE_ORDER: IgIssueCode[] = [
  "badDate",
  "futureDate",
  "noViews",
  "duplicate",
  "unrecognized",
];

export default function ImportScraper() {
  const { t } = useTranslation();
  const { num, compact, date } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const fileRef = useRef<HTMLInputElement>(null);

  const [parsed, setParsed] = useState<IgParsed | null>(null);
  const [tiktok, setTiktok] = useState<TtParsed | null>(null);
  const [includeCollabs, setIncludeCollabs] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<number | null>(null);

  const plans = useMemo(
    () => (parsed ? planInstagram(parsed, accounts, includeCollabs) : []),
    [parsed, accounts, includeCollabs],
  );

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    e.target.value = ""; // lets you pick the same files again later
    setParsed(null);
    setTiktok(null);
    setError("");
    setDone(null);
    if (list.length === 0) return;

    const contents: unknown[] = [];
    for (const file of list) {
      if (file.size > MAX_BYTES) {
        setError("tooBig");
        return;
      }
      let text: string;
      try {
        text = await file.text();
      } catch {
        setError("readFail");
        return;
      }
      try {
        contents.push(JSON.parse(text));
      } catch {
        setError("notJson");
        return;
      }
    }

    /* TikTok and Instagram files look different, so the files say which platform they are */
    const items = contents.flatMap((c) => (Array.isArray(c) ? c : []));
    const tiktokItems = items.filter(isTikTokItem).length;
    if (tiktokItems > 0 && tiktokItems < items.length / 2) {
      setError("mixed");
      return;
    }
    if (tiktokItems > 0) {
      const tt = parseTikTokFiles(contents);
      if (tt.kind === "error") setError(tt.error);
      else setTiktok(tt.data);
      return;
    }

    const result = parseInstagramFiles(contents);
    if (result.kind === "error") {
      setError(result.error);
      return;
    }
    setParsed(result.data);
  };

  const confirm = () => {
    setDone(applyInstagram(plans));
    setParsed(null);
  };

  const matched = plans.filter((p) => p.account);
  const hiddenLikes = matched.reduce((sum, p) => sum + p.hiddenLikes, 0);
  const issues = parsed ? ISSUE_ORDER.filter((code) => (parsed.issues[code] ?? 0) > 0) : [];

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("scraper.title")}</h3>
      <p className="mb-5 max-w-2xl text-sm text-muted">{t("scraper.hint")}</p>

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110"
      >
        <Upload className="h-4 w-4" />
        {t("scraper.choose")}
      </button>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".json,application/json"
        onChange={onFiles}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {t(`scraper.errors.${error}`)}
        </p>
      )}
      {done !== null && (
        <p role="status" className="mt-4 text-sm font-medium text-success">
          {t("scraper.done", { count: done })}
        </p>
      )}

      {tiktok && (
        <TikTokPreview
          parsed={tiktok}
          onDone={(n) => {
            setDone(n);
            setTiktok(null);
          }}
          onCancel={() => setTiktok(null)}
        />
      )}

      {parsed && (
        <div className="mt-5 rounded-xl bg-canvas p-4">
          <p className="font-medium">{t("scraper.previewTitle")}</p>

          <label className="mt-3 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={includeCollabs}
              onChange={(e) => setIncludeCollabs(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer accent-primary"
            />
            <span>
              <span className="font-medium">{t("scraper.includeCollabs")}</span>
              <span className="block text-muted">{t("scraper.collabsHint")}</span>
            </span>
          </label>

          <div className="mt-4">
            <DataTable
              caption={t("scraper.title")}
              rows={plans}
              rowKey={(p) => p.handle}
              minWidth={720}
              columns={[
                {
                  key: "handle",
                  header: t("scraper.colHandle"),
                  className: "max-w-[260px]",
                  cell: (p) => (
                    <div>
                      <p className="font-medium">@{p.handle}</p>
                      {p.account ? (
                        <p className="text-xs text-muted">{p.account.name}</p>
                      ) : (
                        <p className="text-xs text-danger">{t("scraper.noMatch")}</p>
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
                  header: t("scraper.colPosts"),
                  cell: (p) =>
                    p.account && p.fresh.length > 0 ? (
                      <div>
                        <p className="font-medium">{num(p.fresh.length)}</p>
                        <p className="text-xs text-muted">
                          {t("scraper.breakdown", {
                            reels: p.reels,
                            photos: p.photos,
                            carousels: p.carousels,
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
                  key: "collabs",
                  header: t("scraper.colCollabs"),
                  className: "text-muted",
                  cell: (p) =>
                    p.collabCount > 0
                      ? t(includeCollabs ? "scraper.collabsIncluded" : "scraper.collabsLeftOut", {
                          count: p.collabCount,
                          views: compact(p.collabViews),
                        })
                      : "–",
                },
              ]}
            />
          </div>

          <div className="mt-4 space-y-2">
            {matched
              .filter((p) => p.noPosts)
              .map((p) => (
                <p
                  key={p.handle}
                  className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-[#6b4f00]"
                >
                  {t("scraper.noPosts", { handle: p.handle })}
                </p>
              ))}
            {hiddenLikes > 0 && (
              <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-[#6b4f00]">
                {t("scraper.hiddenLikes", { count: hiddenLikes })}
              </p>
            )}
          </div>
          <p className="mt-3 text-xs text-muted">{t("scraper.viewsNote")}</p>

          {issues.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium">{t("scraper.issuesTitle")}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {issues.map((code) => (
                  <li key={code}>{t(`scraper.issues.${code}`, { n: parsed.issues[code] ?? 0 })}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirm}
              disabled={!plans.some((p) => p.willChange)}
              className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
            >
              {t("scraper.confirm")}
            </button>
            <button
              type="button"
              onClick={() => setParsed(null)}
              className="rounded-full bg-surface px-4 py-2 text-sm font-medium"
            >
              {t("scraper.cancel")}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
