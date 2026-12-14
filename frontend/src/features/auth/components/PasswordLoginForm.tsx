import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useFrappeAuthApi } from "@/lib/frappe";
import { toFrappeError } from "@/lib/errors";
import { isValidEmail } from "@/lib/validation";
import { useAccountExists } from "@/features/auth/api";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, TextField } from "@/components/ui";

const NO_ACCOUNT = "no-account";

/**
 * Frappe's login answers 401 "Invalid login credentials" for both an unknown email and a wrong password,
 * so ask the server which one it was. Other errors (disabled account, too many attempts) pass through.
 */
async function explainLoginError(err: unknown, checkAccount: () => Promise<{ exists: boolean }>): Promise<unknown> {
  const error = toFrappeError(err);
  if (error.status !== 401) return err;
  if (error.message === "User disabled or missing") return "This account is disabled. Please contact support.";
  const exists = await checkAccount().then(
    (r) => r.exists,
    () => true, // the check is only a hint; fall back to the usual message
  );
  return exists ? "Incorrect email or password." : NO_ACCOUNT;
}

export type PasswordLoginResult = { deskUser: boolean; homePage: string | null };

/** Email + password login using Frappe's built-in login (via frappe-react-sdk). */
export function PasswordLoginForm({ onSuccess }: { onSuccess: (result: PasswordLoginResult) => void }) {
  const auth = useFrappeAuthApi();
  const accountExists = useAccountExists();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const badEmail = isValidEmail(email) ? null : "Enter a valid email address.";
    const noPassword = password ? null : "Enter your password.";
    setEmailError(badEmail);
    setPasswordError(noPassword);
    if (badEmail || noPassword) return;
    setBusy(true);
    setApiError(null);
    const username = email.trim().toLowerCase();
    try {
      const res = await auth.loginWithUsernamePassword({ username, password });
      // Frappe answers "Logged In" for Desk (staff) users and "No App" for website users.
      onSuccess({ deskUser: res?.message === "Logged In", homePage: res?.home_page ?? null });
    } catch (err) {
      setApiError(await explainLoginError(err, () => accountExists.call({ email: username })));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        error={emailError}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={passwordError}
      />
      <div className="-mt-2 text-right">
        <Link to="/forgot-password" className="text-sm font-semibold text-brand-text hover:underline">
          Forgot password?
        </Link>
      </div>
      {apiError === NO_ACCOUNT ? (
        <Alert tone="error">
          No account found for this email.{" "}
          <Link to="/signup" className="font-semibold underline">
            Create an account
          </Link>
        </Alert>
      ) : (
        <ErrorAlert error={apiError} />
      )}
      <Button type="submit" full loading={busy}>
        Log in
      </Button>
    </form>
  );
}
