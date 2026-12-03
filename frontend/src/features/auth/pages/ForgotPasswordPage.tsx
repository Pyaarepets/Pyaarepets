import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, TextField } from "@/components/ui";
import { useResetPassword } from "@/features/auth/api";
import { usePageTitle } from "@/lib/usePageTitle";
import { isValidEmail } from "@/lib/validation";

/** Request a reset link (Frappe's reset_password; the answer never says whether the email exists). */
export default function ForgotPasswordPage() {
  usePageTitle("Reset password");
  const reset = useResetPassword();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email)) return setError("Enter a valid email address.");
    try {
      await reset.call({ user: email.trim().toLowerCase() });
      setSent(true);
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <AuthShell title={sent ? "Check your inbox" : "Reset your password"}>
      {sent ? (
        <Alert tone="success">If an account exists for {email}, a reset link is on its way.</Alert>
      ) : (
        <form noValidate onSubmit={submit} className="space-y-5">
          <p className="text-ink-muted">Enter your account email and we'll send a reset link.</p>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => (setEmail(e.target.value), setError(""))}
            error={error}
          />
          <ErrorAlert error={reset.error} />
          <Button type="submit" full loading={reset.loading}>
            Send reset link
          </Button>
        </form>
      )}
      <Link to="/sign-in" className="mt-6 inline-block font-semibold text-brand-text">
        Back to log in
      </Link>
    </AuthShell>
  );
}
