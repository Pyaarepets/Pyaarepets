import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, TextField } from "@/components/ui";
import { useUpdatePassword } from "@/features/auth/api";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

const MIN_LENGTH = 8;

/** Set a new password from the emailed link (Frappe's update_password with the reset key). */
export default function UpdatePasswordPage() {
  usePageTitle("New password");
  const [params] = useSearchParams();
  const key = params.get("key");
  const update = useUpdatePassword();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (password.length < MIN_LENGTH) found.password = `Use at least ${MIN_LENGTH} characters.`;
    if (confirm !== password) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const next = await update.call({ key, new_password: password, logout_all_sessions: 1 });
      hardNavigate(typeof next === "string" && next.startsWith("/") ? next : "/home");
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <AuthShell title="Set a new password">
      {key ? (
        <form noValidate onSubmit={submit} className="space-y-5">
          <TextField label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <p className="text-sm text-ink-muted">Updating your password signs you out on all other devices.</p>
          <ErrorAlert error={update.error} />
          <Button type="submit" full loading={update.loading}>
            Update password
          </Button>
        </form>
      ) : (
        <Alert>This reset link is incomplete. Request a new one.</Alert>
      )}
      <Link to="/forgot-password" className="mt-6 inline-block font-semibold text-brand-text">
        Request a new link
      </Link>
    </AuthShell>
  );
}
