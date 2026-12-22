import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import {
  changePassword,
  checkNewPassword,
  MIN_PASSWORD,
  type PasswordProblem,
} from "@/lib/password";
import { useAuthStore } from "@/store/useAuthStore";

const empty = { current: "", next: "", repeat: "" };
type Field = keyof typeof empty;

const fields: Array<{ key: Field; autoComplete: string }> = [
  { key: "current", autoComplete: "current-password" },
  { key: "next", autoComplete: "new-password" },
  { key: "repeat", autoComplete: "new-password" },
];

export default function ChangePassword() {
  const { t } = useTranslation();
  const email = useAuthStore((s) => s.session?.user.email);
  const [values, setValues] = useState(empty);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<PasswordProblem | null>(null);
  if (!email) return null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "saving") return;
    const invalid =
      checkNewPassword(values.next, values.repeat) ??
      (values.next === values.current ? "same" : null);
    setProblem(invalid);
    if (invalid) return;
    setState("saving");
    const failed = await changePassword(email, values.current, values.next);
    setProblem(failed);
    setState(failed ? "idle" : "saved");
    if (!failed) {
      setValues(empty);
      setVisible(false);
    }
  };

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("password.title")}</h3>
      <p className="mb-4 text-sm text-muted">{t("password.hint", { email })}</p>
      <form onSubmit={onSubmit} className="max-w-md space-y-4">
        {/* Tells password managers which login to update */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        {fields.map(({ key, autoComplete }) => (
          <div key={key}>
            <label htmlFor={`password-${key}`} className="mb-1.5 block text-xs text-muted">
              {t(`password.${key}`)}
            </label>
            <input
              id={`password-${key}`}
              type={visible ? "text" : "password"}
              autoComplete={autoComplete}
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={state === "saving"}
              value={values[key]}
              onChange={(e) => {
                setValues({ ...values, [key]: e.target.value });
                setProblem(null);
                setState("idle");
              }}
              aria-describedby={key === "next" ? "password-rule" : undefined}
              className="h-10 w-full rounded-full bg-canvas px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-primary/40"
            />
            {key === "next" && (
              <p id="password-rule" className="mt-1.5 text-xs text-muted">
                {t("password.rule", { min: MIN_PASSWORD })}
              </p>
            )}
          </div>
        ))}
        <label className="flex w-fit items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => setVisible(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          {t("password.show")}
        </label>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {t(`password.errors.${problem}`, { min: MIN_PASSWORD })}
          </p>
        )}
        {state === "saved" && (
          <p role="status" className="text-sm text-success">
            {t("password.saved")}
          </p>
        )}
        <button
          type="submit"
          disabled={state === "saving"}
          className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-60"
        >
          {state === "saving" ? t("password.saving") : t("password.submit")}
        </button>
      </form>
    </Card>
  );
}
