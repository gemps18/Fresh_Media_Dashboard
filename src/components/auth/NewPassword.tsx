import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  checkNewPassword,
  MIN_PASSWORD,
  setForgottenPassword,
  type PasswordProblem,
} from "@/lib/password";
import { supabase } from "@/lib/supabase";
import { endRecovery } from "@/store/useAuthStore";
import AuthCard from "./AuthCard";
import { authButton, authField, authLabel, authLink } from "./styles";

/* Shown after opening the link in a reset email, before the dashboard */
export default function NewPassword({ email }: { email: string }) {
  const { t } = useTranslation();
  const [values, setValues] = useState({ next: "", repeat: "" });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<PasswordProblem | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const invalid = checkNewPassword(values.next, values.repeat);
    setProblem(invalid);
    if (invalid) return;
    setBusy(true);
    const failed = await setForgottenPassword(values.next);
    setBusy(false);
    setProblem(failed);
    if (!failed) endRecovery();
  };

  return (
    <AuthCard title={t("reset.newTitle")} subtitle={t("reset.newSubtitle", { email })}>
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Tells password managers which login to update */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        {(["next", "repeat"] as const).map((key) => (
          <div key={key}>
            <label htmlFor={`reset-${key}`} className={authLabel}>
              {t(`password.${key}`)}
            </label>
            <input
              id={`reset-${key}`}
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={busy}
              value={values[key]}
              onChange={(e) => {
                setValues({ ...values, [key]: e.target.value });
                setProblem(null);
              }}
              aria-describedby={key === "next" ? "reset-rule" : undefined}
              className={authField}
            />
            {key === "next" && (
              <p id="reset-rule" className="mt-1.5 text-xs text-muted">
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
        <button type="submit" disabled={busy} className={authButton}>
          {busy ? t("reset.saving") : t("reset.save")}
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          void supabase?.auth.signOut({ scope: "local" });
        }}
        className={`mt-5 ${authLink}`}
      >
        {t("reset.back")}
      </button>
    </AuthCard>
  );
}
