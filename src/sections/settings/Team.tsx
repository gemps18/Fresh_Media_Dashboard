import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { useTaskStore } from "@/store/useTaskStore";
import { capitalize, renameMember } from "@/lib/tasks";
import type { TeamMember } from "@/types";

function MemberRow({ member }: { member: TeamMember }) {
  const { t } = useTranslation();
  const [name, setName] = useState(member.name);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const trimmed = capitalize(name.trim());

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || trimmed === member.name || state === "saving") return;
    setState("saving");
    setName(trimmed);
    setState((await renameMember(member.id, trimmed)) ? "saved" : "error");
  };

  return (
    <li className="rounded-xl bg-canvas p-4">
      <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
        <input
          value={name}
          maxLength={60}
          onChange={(e) => {
            setName(e.target.value);
            setState("idle");
          }}
          aria-label={t("team.nameFor", { email: member.email })}
          className="h-10 min-w-[160px] flex-1 rounded-full bg-surface px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40"
        />
        <span className="min-w-[160px] flex-1 truncate text-sm text-muted">{member.email}</span>
        {state === "saved" && (
          <span role="status" className="text-sm text-success">
            {t("settings.saved")}
          </span>
        )}
        {state === "error" && (
          <span role="alert" className="text-sm text-danger">
            {t("team.saveError")}
          </span>
        )}
        <button
          type="submit"
          disabled={!trimmed || trimmed === member.name || state === "saving"}
          className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40"
        >
          {t("team.save")}
        </button>
      </form>
    </li>
  );
}

export default function Team() {
  const { t } = useTranslation();
  const members = useTaskStore((s) => s.members);
  if (members.length === 0) return null;
  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("team.title")}</h3>
      <p className="mb-4 text-sm text-muted">{t("team.hint")}</p>
      <ul className="space-y-3">
        {members.map((m) => (
          <MemberRow key={m.id} member={m} />
        ))}
      </ul>
    </Card>
  );
}
