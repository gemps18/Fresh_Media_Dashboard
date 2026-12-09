import { useRef, useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { useFormat } from "@/lib/format";
import { applyBackup, downloadBackup, parseBackup, type BackupData } from "@/lib/backup";

const MAX_BYTES = 10 * 1024 * 1024;

export default function Backup() {
  const { t } = useTranslation();
  const { date } = useFormat();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupData | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets you pick the same file again later
    setDone(false);
    setPending(null);
    setError("");
    if (!file) return;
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
    const result = parseBackup(text);
    if (result.kind === "error") {
      setError(result.error);
      return;
    }
    setPending(result.data);
  };

  const exportedAt = pending ? Date.parse(pending.exportedAt) : NaN;

  const button =
    "flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium hover:brightness-110";

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("settings.backup.title")}</h3>
      <p className="mb-5 max-w-2xl text-sm text-muted">{t("settings.backup.hint")}</p>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={downloadBackup} className={`${button} bg-primary text-white`}>
          <Download className="h-4 w-4" />
          {t("settings.backup.export")}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={`${button} bg-canvas text-ink`}
        >
          <Upload className="h-4 w-4" />
          {t("settings.backup.import")}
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

      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {t(`settings.backup.errors.${error}`)}
        </p>
      )}
      {done && (
        <p role="status" className="mt-4 text-sm font-medium text-success">
          {t("settings.backup.done")}
        </p>
      )}

      {pending && (
        <div className="mt-5 rounded-xl bg-canvas p-4">
          <p className="font-medium">{t("settings.backup.pendingTitle")}</p>
          <p className="mt-1 text-sm text-muted">
            {t("settings.backup.summary", {
              accounts: pending.accounts.length,
              ideas: pending.ideas.length,
              date: Number.isNaN(exportedAt) ? "–" : date(exportedAt),
            })}
          </p>
          <p className="mt-2 text-sm">{t("settings.backup.pendingWarn")}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                applyBackup(pending);
                setPending(null);
                setDone(true);
              }}
              className="rounded-full bg-danger px-4 py-1.5 text-sm font-medium text-white"
            >
              {t("settings.backup.replace")}
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="rounded-full bg-surface px-4 py-1.5 text-sm font-medium"
            >
              {t("settings.cancel")}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}