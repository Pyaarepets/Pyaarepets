import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useFrappeAuthApi } from "@/lib/frappe";
import { toFrappeError } from "@/lib/errors";
import { isValidEmail } from "@/lib/validation";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, TextField } from "@/components/ui";

export type PasswordLoginResult = { deskUser: boolean; homePage: string | null };

/** Email + password login using Frappe's built-in login (via frappe-react-sdk). */
export function PasswordLoginForm({ onSuccess }: { onSuccess: (result: PasswordLoginResult) => void }) {
  const auth = useFrappeAuthApi();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email) || !password) {
      setFieldError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setFieldError(null);
    setApiError(null);
    try {
      const res = await auth.loginWithUsernamePassword({ username: email.trim().toLowerCase(), password });
      // Frappe answers "Logged In" for Desk (staff) users and "No App" for website users.
      onSuccess({ deskUser: res?.message === "Logged In", homePage: res?.home_page ?? null });
    } catch (err) {
      setApiError(toFrappeError(err).status === 401 ? "Incorrect email or password." : err);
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
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldError}
      />
      <div className="-mt-2 text-right">
        <Link to="/forgot-password" className="text-sm font-semibold text-brand-text hover:underline">
          Forgot password?
        </Link>
      </div>
      <ErrorAlert error={apiError} />
      <Button type="submit" full loading={busy}>
        Log in
      </Button>
    </form>
  );
}
