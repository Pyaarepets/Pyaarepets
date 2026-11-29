import { useState, type FormEvent } from "react";
import { useFrappeAuthApi } from "@/lib/frappe";
import { toFrappeError } from "@/lib/errors";
import { isValidEmail } from "@/lib/validation";
import { Button, TextField } from "@/components/ui";

export type PasswordLoginResult = { deskUser: boolean; homePage: string | null };

/** Email + password login using Frappe's built-in login (via frappe-react-sdk). */
export function PasswordLoginForm({ onSuccess }: { onSuccess: (result: PasswordLoginResult) => void }) {
  const auth = useFrappeAuthApi();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email) || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await auth.loginWithUsernamePassword({ username: email.trim().toLowerCase(), password });
      // Frappe answers "Logged In" for Desk (staff) users and "No App" for website users.
      onSuccess({ deskUser: res?.message === "Logged In", homePage: res?.home_page ?? null });
    } catch (err) {
      const fe = toFrappeError(err);
      setError(fe.status === 401 ? "Incorrect email or password." : fe.message);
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
        error={error}
        hint="Set a password from your profile after signing up with email OTP."
      />
      <Button type="submit" full loading={busy}>
        Log in
      </Button>
    </form>
  );
}
