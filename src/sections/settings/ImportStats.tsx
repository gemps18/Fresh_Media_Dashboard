import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Copy, Download, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { useAccountStore } from "@/store/useAccountStore";
import { useFormat } from "@/lib/format";
import { PLATFORM_META } from "@/lib/platforms";
import {
  applyStats,
  claudePrompt,
  downloadText,
  parseStatsFile,
  planImport,
  statsTemplate,
  type Issue,
  type ParsedStats,
} from "@/lib/statsImport";

const MAX_BYTES = 5 * 1024 * 1024;

interface Failure {
  code: string;
  issues: Issue[];
}

function IssueList({ issues }: { issues: Issue[] }) {
  const { t } = useTranslation();
  if (issues.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1.5 text-sm">
      {issues.map((issue) => (
        <li key={issue.code}>
          <span className="font-medium">
            {t(`settings.import.issues.${issue.code}`, { n: issue.count })}
          </span>
          {issue.examples.length > 0 && (
            <span className="text-muted"> · {issue.examples.map((e) => `“${e}”`).join(", ")}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function ImportStats() {
  const { t } = useTranslation();
  const { num, date } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const activeId = useAccountStore((s) => s.activeAccountId);
  const fileRef = useRef<HTMLInputElement>(null);

  const [chosenId, setChosenId] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedStats | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [done, setDone] = useState<{ name: string; date: string } | null>(null);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  /* Follows the active account until you pick another one here */
  const target =
    accounts.find((a) => a.id === chosenId) ??
    accounts.find((a) => a.id === activeId) ??
    accounts[0];

  const plan = useMemo(() => (parsed ? planImport(parsed, target) : null), [parsed, target]);
  const prompt = claudePrompt(target);

  const reset = () => {
    setParsed(null);
    setFailure(null);
    setDone(null);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets you pick the same file again later
    reset();
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setFailure({ code: "tooBig", issues: [] });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setFailure({ code: "readFail", issues: [] });
      return;
    }
    const result = parseStatsFile(text);
    if (result.kind === "error") {
      setFailure({ code: result.error, issues: result.issues ?? [] });
      return;
    }
    setParsed(result.data);
  };

  const confirm = () => {
    if (!plan) return;
    applyStats(target.id, plan);
    setDone({ name: target.name, date: date(plan.dataAsOf) });
    setParsed(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  };

  const button =
    "flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium hover:brightness-110";

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("settings.import.title")}</h3>
      <p className="mb-5 max-w-2xl text-sm text-muted">{t("settings.import.hint")}</p>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">{t("settings.import.target")}</span>
          <select
            value={target.id}
            onChange={(e) => {
              setChosenId(e.target.value);
              setDone(null);
              setCopied(null);
            }}
            className="h-10 cursor-pointer rounded-full bg-canvas px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id} className="bg-surface text-ink">
                {a.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={`${button} bg-primary text-white`}
        >
          <Upload className="h-4 w-4" />
          {t("settings.import.choose")}
        </button>
        <button
          type="button"
          onClick={() => downloadText("fresh-media-stats-template.json", statsTemplate(target))}
          className={`${button} bg-canvas text-ink`}
        >
          <Download className="h-4 w-4" />
          {t("settings.import.template")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={onFile}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>

      <details className="mt-5 rounded-xl bg-canvas p-4">
        <summary className="cursor-pointer text-sm font-medium">
          {t("settings.import.promptTitle")}
        </summary>
        <p className="mt-3 text-sm text-muted">{t("settings.import.promptHint")}</p>
        <textarea
          readOnly
          rows={10}
          value={prompt}
          aria-label={t("settings.import.promptLabel")}
          onFocus={(e) => e.currentTarget.select()}
          className="mt-3 w-full resize-y rounded-xl bg-surface p-3 font-mono text-xs text-ink outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={copy} className={`${button} bg-primary text-white`}>
            <Copy className="h-4 w-4" />
            {t("settings.import.copy")}
          </button>
          {copied === "ok" && (
            <span role="status" className="text-sm font-medium text-success">
              {t("settings.import.copied")}
            </span>
          )}
          {copied === "fail" && (
            <span role="alert" className="text-sm text-danger">
              {t("settings.import.copyFail")}
            </span>
          )}
        </div>
      </details>

      {failure && (
        <div role="alert" className="mt-5">
          <p className="text-sm text-danger">{t(`settings.import.errors.${failure.code}`)}</p>
          {failure.issues.length > 0 && <IssueList issues={failure.issues} />}
        </div>
      )}

      {done && (
        <p role="status" className="mt-5 text-sm font-medium text-success">
          {t("settings.import.done", done)}
        </p>
      )}

      {parsed && plan && (
        <div className="mt-5 rounded-xl bg-canvas p-4">
          <p className="font-medium">{t("settings.import.previewTitle", { name: target.name })}</p>
          <p className="mt-1 text-sm text-muted">
            {t("settings.import.asOf", { date: date(plan.dataAsOf) })}
            {plan.raised && ` · ${t("settings.import.raised")}`}
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-surface text-left text-xs text-muted">
                  <th className="pb-2 font-medium">{t("settings.import.colPlatform")}</th>
                  <th className="pb-2 text-right font-medium">
                    {t("settings.import.colFollowers")}
                  </th>
                  <th className="pb-2 text-right font-medium">{t("settings.import.colPosts")}</th>
                  <th className="pb-2 text-right font-medium">
                    {t("settings.import.colReplaces")}
                  </th>
                  <th className="pb-2 pl-4 font-medium">{t("settings.import.colPeriod")}</th>
                </tr>
              </thead>
              <tbody>
                {plan.platforms.map((row) => (
                  <tr key={row.platform} className="border-b border-surface last:border-0">
                    <td className="py-2.5 pr-3">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: PLATFORM_META[row.platform].color }}
                        />
                        {PLATFORM_META[row.platform].name}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {row.followers !== undefined ? num(row.followers) : "–"}
                    </td>
                    <td className="py-2.5 text-right font-medium">
                      {row.posts > 0 ? num(row.posts) : "–"}
                    </td>
                    <td className="py-2.5 text-right">{row.posts > 0 ? num(row.replaces) : "–"}</td>
                    <td className="py-2.5 pl-4 whitespace-nowrap text-muted">
                      {row.oldest && row.newest
                        ? `${date(row.oldest, { day: "numeric", month: "short" })} – ${date(row.newest)}`
                        : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(plan.hashtags.updated > 0 || plan.hashtags.added > 0) && (
            <p className="mt-3 text-sm">
              {t("settings.import.hashtagsLine", {
                updated: plan.hashtags.updated,
                added: plan.hashtags.added,
                kept: plan.hashtags.kept,
              })}
            </p>
          )}
          <p className="mt-2 text-xs text-muted">{t("settings.import.keptNote")}</p>

          <div className="mt-3 space-y-2">
            {plan.platforms
              .filter((row) => !row.hasHandle)
              .map((row) => (
                <p
                  key={row.platform}
                  className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-[#6b4f00]"
                >
                  {t("settings.import.noHandle", { platform: PLATFORM_META[row.platform].name })}
                </p>
              ))}
            {plan.hashtags.skippedPosts > 0 && (
              <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-[#6b4f00]">
                {t("settings.import.hashtagSkipped", { n: plan.hashtags.skippedPosts })}
              </p>
            )}
          </div>

          {parsed.issues.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium">{t("settings.import.issuesTitle")}</p>
              <IssueList issues={parsed.issues} />
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirm}
              className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110"
            >
              {t("settings.import.confirm", { name: target.name })}
            </button>
            <button
              type="button"
              onClick={() => setParsed(null)}
              className="rounded-full bg-surface px-4 py-2 text-sm font-medium"
            >
              {t("settings.import.cancel")}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
