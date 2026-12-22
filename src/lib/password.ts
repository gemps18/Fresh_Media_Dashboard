import { supabase } from "@/lib/supabase";

export const MIN_PASSWORD = 8;
const MAX_PASSWORD_BYTES = 72; // Supabase refuses anything longer

export type PasswordProblem =
  "tooShort" | "tooLong" | "mismatch" | "same" | "wrongCurrent" | "weak" | "tooMany" | "failed";

/* What can be checked before anything is sent. null means the new password is fine. */
export function checkNewPassword(next: string, repeat: string): PasswordProblem | null {
  if (next.length < MIN_PASSWORD) return "tooShort";
  if (new TextEncoder().encode(next).length > MAX_PASSWORD_BYTES) return "tooLong";
  if (next !== repeat) return "mismatch";
  return null;
}

function problemFrom(error: { code?: string; status?: number }): PasswordProblem {
  if (error.code === "weak_password") return "weak";
  if (error.code === "same_password") return "same";
  if (error.code === "over_request_rate_limit" || error.status === 429) return "tooMany";
  return "failed";
}

/* Changes the password of the signed-in person. Returns null when it worked.
   Signing in again first proves they know the current password, so nobody can take over
   a login from a computer that was left open. */
export async function changePassword(
  email: string,
  current: string,
  next: string,
): Promise<PasswordProblem | null> {
  if (!supabase) return "failed";
  const check = await supabase.auth.signInWithPassword({ email, password: current });
  if (check.error) {
    return check.error.code === "invalid_credentials" ? "wrongCurrent" : problemFrom(check.error);
  }
  const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
  if (error) return problemFrom(error);
  /* The password is already changed here, so a failure to sign out other devices isn't an error */
  await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
  return null;
}

/* Emails a link that opens the dashboard on the new-password screen. Supabase answers the same way
   for an unknown address, so this doesn't reveal who has a login. */
export async function sendResetEmail(email: string): Promise<"tooMany" | "failed" | null> {
  if (!supabase) return "failed";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  if (!error) return null;
  return problemFrom(error) === "tooMany" ? "tooMany" : "failed";
}

/* For someone who came in through a reset email, so there is no current password to ask for */
export async function setForgottenPassword(next: string): Promise<PasswordProblem | null> {
  if (!supabase) return "failed";
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return problemFrom(error);
  await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
  return null;
}
