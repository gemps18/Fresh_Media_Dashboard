import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { Hash, Pause, Play, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import SidePanel from "@/components/ui/SidePanel";
import { useAccountStore, useActiveAccount } from "@/store/useAccountStore";
import { PLATFORM_META } from "@/lib/platforms";
import type { Platform, TrackedHashtag } from "@/types";

type Choice = "tt" | "ig" | "both";
const CHOICES: Choice[] = ["tt", "ig", "both"];

const toPlatforms = (c: Choice): Platform[] => (c === "both" ? ["tt", "ig"] : [c]);
const toChoice = (p: Platform[]): Choice =>
  p.includes("tt") && p.includes("ig") ? "both" : p.includes("ig") ? "ig" : "tt";

function ChoiceGroup({ value, onChange }: { value: Choice; onChange: (c: Choice) => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t("trends.platformFor")}
      className="inline-flex rounded-full bg-surface p-0.5"
    >
      {CHOICES.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={clsx(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors",
            value === c ? "bg-primary text-white" : "text-ink hover:bg-canvas",
          )}
        >
          {c === "both" ? t("trends.both") : PLATFORM_META[c].name}
        </button>
      ))}
    </div>
  );
}

export default function HashtagEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const account = useActiveAccount();
  const updateAccount = useAccountStore((s) => s.updateAccount);

  const [text, setText] = useState("");
  const [choice, setChoice] = useState<Choice>("both");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);

  const save = (hashtags: TrackedHashtag[]) => updateAccount(account.id, { hashtags });
  const change = (tag: string, patch: Partial<TrackedHashtag>) =>
    save(account.hashtags.map((h) => (h.tag === tag ? { ...h, ...patch } : h)));

  const add = (e: FormEvent) => {
    e.preventDefault();
    const tag = text.trim().replace(/^#+/, "").replace(/\s+/g, "").toLowerCase();
    if (!tag) return;
    if (account.hashtags.some((h) => h.tag === tag)) {
      setError(t("trends.duplicate"));
      return;
    }
    save([...account.hashtags, { tag, platforms: toPlatforms(choice), paused: false, posts: [] }]);
    setText("");
    setError("");
  };

  const close = () => {
    setConfirming(null);
    setError("");
    onClose();
  };

  return (
    <SidePanel open={open} onClose={close} title={t("trends.editorTitle")}>
      <form onSubmit={add} className="space-y-3">
        <label className="block text-sm font-medium" htmlFor="new-hashtag">
          {t("trends.addLabel")}
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Hash className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="new-hashtag"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError("");
              }}
              placeholder={t("trends.addPlaceholder")}
              className="h-10 w-full rounded-full bg-canvas pr-4 pl-9 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-primary px-5 text-sm font-medium text-white hover:brightness-110"
          >
            {t("trends.add")}
          </button>
        </div>
        <ChoiceGroup value={choice} onChange={setChoice} />
        {error && <p className="text-sm text-danger">{error}</p>}
      </form>

      <h3 className="mt-8 mb-3 text-sm font-semibold text-muted">
        {t("trends.tracked")} ({account.hashtags.length})
      </h3>
      <ul className="space-y-3">
        {account.hashtags.map((h) => (
          <li key={h.tag} className={clsx("rounded-xl bg-canvas p-4", h.paused && "opacity-60")}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1 font-medium">
                <Hash className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">{h.tag}</span>
              </span>
              {h.paused && (
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-[#6b4f00]">
                  {t("trends.paused")}
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <ChoiceGroup
                value={toChoice(h.platforms)}
                onChange={(c) => change(h.tag, { platforms: toPlatforms(c) })}
              />

              {confirming === h.tag ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted">{t("trends.confirmRemove")}</span>
                  <button
                    type="button"
                    onClick={() => {
                      save(account.hashtags.filter((x) => x.tag !== h.tag));
                      setConfirming(null);
                    }}
                    className="rounded-full bg-danger px-3 py-1 font-medium text-white"
                  >
                    {t("trends.confirm")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    className="rounded-full px-2 py-1 hover:bg-surface"
                  >
                    {t("trends.cancel")}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => change(h.tag, { paused: !h.paused })}
                    className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium hover:bg-surface"
                  >
                    {h.paused ? (
                      <Play className="h-3.5 w-3.5" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" />
                    )}
                    {h.paused ? t("trends.resume") : t("trends.pause")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(h.tag)}
                    className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-danger hover:bg-surface"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t("trends.remove")}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-xs leading-relaxed text-muted">{t("trends.refreshNote")}</p>
    </SidePanel>
  );
}
