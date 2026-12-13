import { useState, type FormEvent } from "react";
import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { supabase } from "@/lib/supabase";

const field =
  "bg-canvas text-ink placeholder:text-muted focus:ring-primary/40 h-11 w-full rounded-full px-5 text-sm outline-none focus:ring-2";

export default function SignIn() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setFailed(false);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setFailed(true);
    setBusy(false);
  };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3 text-primary">
          <Zap className="h-8 w-8" />
          <span className="text-2xl font-bold">{t("app.name")}</span>
        </div>
        <h1 className="text-xl font-semibold">{t("auth.title")}</h1>
        <p className="mb-6 text-sm text-muted">{t("auth.subtitle")}</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-muted">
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
              className={field}
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-muted">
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
              className={field}
            />
          </div>

          {failed && (
            <p role="alert" className="text-sm text-danger">
              {t("auth.error")}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-full bg-primary text-sm font-medium text-white hover:brightness-110 disabled:opacity-60"
          >
            {busy ? t("auth.submitting") : t("auth.submit")}
          </button>
        </form>
      </Card>
    </div>
  );
}
