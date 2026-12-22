import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { sendResetEmail } from "@/lib/password";
import AuthCard from "./AuthCard";
import { authButton, authField, authLabel, authLink } from "./styles";

export default function ForgotPassword({
  initialEmail,
  onBack,
}: {
  initialEmail: string;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [problem, setProblem] = useState<"tooMany" | "failed" | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setProblem(null);
    const failed = await sendResetEmail(email.trim());
    setProblem(failed);
    setState(failed ? "idle" : "sent");
  };

  return (
    <AuthCard title={t("reset.title")} subtitle={t("reset.subtitle")}>
      {state === "sent" ? (
        <p role="status" className="text-sm">
          {t("reset.sent", { email: email.trim() })}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className={authLabel}>
              {t("auth.email")}
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setProblem(null);
              }}
              className={authField}
            />
          </div>
          {problem && (
            <p role="alert" className="text-sm text-danger">
              {t(`reset.errors.${problem}`)}
            </p>
          )}
          <button type="submit" disabled={state === "sending"} className={authButton}>
            {state === "sending" ? t("reset.sending") : t("reset.send")}
          </button>
        </form>
      )}
      <button type="button" onClick={onBack} className={`mt-5 ${authLink}`}>
        {t("reset.back")}
      </button>
    </AuthCard>
  );
}
