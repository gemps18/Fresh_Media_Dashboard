import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import AuthCard from "./AuthCard";
import ForgotPassword from "./ForgotPassword";
import { authButton, authField, authLabel, authLink } from "./styles";

export default function SignIn() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [forgot, setForgot] = useState(false);
  const linkFailed = useAuthStore((s) => s.linkFailed);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setFailed(false);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setFailed(true);
    setBusy(false);
  };

  if (forgot) return <ForgotPassword initialEmail={email} onBack={() => setForgot(false)} />;

  return (
    <AuthCard title={t("auth.title")} subtitle={t("auth.subtitle")}>
      {linkFailed && (
        <p role="alert" className="mb-4 text-sm text-danger">
          {t("reset.linkFailed")}
        </p>
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="auth-email" className={authLabel}>
            {t("auth.email")}
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFailed(false);
            }}
            className={authField}
          />
        </div>
        <div>
          <label htmlFor="auth-password" className={authLabel}>
            {t("auth.password")}
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFailed(false);
            }}
            className={authField}
          />
        </div>

        {failed && (
          <p role="alert" className="text-sm text-danger">
            {t("auth.error")}
          </p>
        )}

        <button type="submit" disabled={busy} className={authButton}>
          {busy ? t("auth.submitting") : t("auth.submit")}
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          setForgot(true);
          useAuthStore.setState({ linkFailed: false });
        }}
        className={`mt-5 ${authLink}`}
      >
        {t("reset.forgot")}
      </button>
    </AuthCard>
  );
}
