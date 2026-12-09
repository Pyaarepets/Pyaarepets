import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, TextField } from "@/components/ui";
import { useUpdatePassword } from "@/features/auth/api";
import { MIN_PASSWORD_LENGTH, passwordError } from "@/lib/validation";

/** New password + confirm, saved with Frappe's update_password and a reset key (logs the user in). */
export function NewPasswordForm({ resetKey, onDone }: { resetKey: string; onDone: (next: string) => void }) {
  const update = useUpdatePassword();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    const weak = passwordError(password);
    if (weak) found.password = weak;
    if (confirm !== password) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const next = await update.call({ key: resetKey, new_password: password, logout_all_sessions: 1 });
      onDone(typeof next === "string" && next.startsWith("/") ? next : "/home");
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        autoFocus
      />
      <TextField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={errors.confirm}
      />
      <ErrorAlert error={update.error} />
      <Button type="submit" full loading={update.loading}>
        Save password
      </Button>
    </form>
  );
}
