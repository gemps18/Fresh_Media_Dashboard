import { useState, type FormEvent } from "react";
import clsx from "clsx";
import {
  ExternalLink,
  Hash,
  MessageCircle,
  Quote,
  Sparkles,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import IdeaPicker from "@/components/ui/IdeaPicker";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { Idea, ResearchKind } from "@/types";

const KINDS: { kind: ResearchKind; icon: LucideIcon }[] = [
  { kind: "inspiration", icon: Sparkles },
  { kind: "competitor", icon: Users },
  { kind: "question", icon: MessageCircle },
  { kind: "keyword", icon: Hash },
  { kind: "hook", icon: Quote },
];

/* Only http and https links are accepted */
function normalizeUrl(raw: string) {
  const v = raw.trim();
  if (!v) return undefined;
  const withProtocol = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    return new URL(withProtocol).href;
  } catch {
    return undefined;
  }
}

function ResearchBoard({ idea }: { idea: Idea }) {
  const { t } = useTranslation();
  const updateIdea = usePlannerStore((s) => s.updateIdea);

  const [kind, setKind] = useState<ResearchKind>("inspiration");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const withUrl = kind === "inspiration" || kind === "competitor";

  const add = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    let link: string | undefined;
    if (withUrl && url.trim()) {
      link = normalizeUrl(url);
      if (!link) {
        setError(t("research.invalidUrl"));
        return;
      }
    }
    updateIdea(idea.id, {
      research: [...idea.research, { id: crypto.randomUUID(), kind, text: value, url: link }],
    });
    setText("");
    setUrl("");
    setError("");
  };

  const remove = (id: string) =>
    updateIdea(idea.id, { research: idea.research.filter((r) => r.id !== id) });

  const input =
    "h-11 rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";

  return (
    <>
      <Card>
        <h3 className="mb-4 text-xl font-semibold">{t("research.addTo")}</h3>
        <div className="mb-4 flex flex-wrap gap-2">
          {KINDS.map(({ kind: k, icon: Icon }) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setError("");
              }}
              className={clsx(
                "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                kind === k ? "bg-primary text-white" : "bg-canvas text-ink hover:brightness-95",
              )}
            >
              <Icon className="h-4 w-4" />
              {t(`research.kinds.${k}`)}
            </button>
          ))}
        </div>
        <form onSubmit={add} className="flex flex-wrap gap-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t(`research.placeholders.${kind}`)}
            aria-label={t(`research.placeholders.${kind}`)}
            className={clsx(input, "min-w-[220px] flex-[2]")}
          />
          {withUrl && (
            <input
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError("");
              }}
              placeholder={t("research.urlPlaceholder")}
              aria-label={t("research.urlPlaceholder")}
              className={clsx(input, "min-w-[180px] flex-1")}
            />
          )}
          <button
            type="submit"
            className="h-11 rounded-full bg-primary px-6 text-sm font-medium text-white hover:brightness-110"
          >
            {t("research.save")}
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Card>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {KINDS.map(({ kind: k, icon: Icon }) => {
          const items = idea.research.filter((r) => r.kind === k);
          return (
            <Card key={k}>
              <div className="mb-3 flex items-center gap-3">
                <Icon className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-semibold">{t(`research.kinds.${k}`)}</h3>
                <span className="ml-auto rounded-full bg-canvas px-2.5 py-0.5 text-xs text-muted">
                  {items.length}
                </span>
              </div>
              {items.length === 0 ? (
                <p className="text-sm text-muted">{t("research.empty")}</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start gap-2 rounded-xl bg-canvas px-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="break-words">{item.text}</p>
                        {k === "hook" &&
                          (idea.hook === item.text ? (
                            <span className="mt-1 inline-block text-xs font-medium text-success">
                              {t("research.currentHook")}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateIdea(idea.id, { hook: item.text })}
                              className="mt-1 text-xs font-medium text-primary hover:underline"
                            >
                              {t("research.useAsHook")}
                            </button>
                          ))}
                      </div>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={item.url}
                          className="mt-0.5 text-muted hover:text-primary"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        aria-label={t("research.delete")}
                        title={t("research.delete")}
                        className="mt-0.5 text-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

export default function Research() {
  const { t } = useTranslation();
  return (
    <IdeaPicker title={t("nav.research")}>
      {(idea) => <ResearchBoard key={idea.id} idea={idea} />}
    </IdeaPicker>
  );
}
