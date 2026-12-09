import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, TextField } from "@/components/ui";
import { useSetPassword, type Profile } from "@/features/profile/api";
import { toFrappeError } from "@/lib/errors";
import { MIN_PASSWORD_LENGTH, passwordError } from "@/lib/validation";

/** Change the password (or set one, for Google sign-ups) on the Frappe User. */
export function PasswordCard({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const { call: setPassword } = useSetPassword();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(null);
    const weak = passwordError(next);
    if (weak) return setError(weak);
    if (next !== confirm) return setError("Passwords don't match.");
    setError(null);
    setBusy(true);
    try {
      await setPassword(profile.has_password ? { new_password: next, current_password: current } : { new_password: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      setSaved(profile.has_password ? "Password changed." : "Password set.");
      onChanged();
    } catch (err) {
      setError(toFrappeError(err).status === 401 ? "Current password is incorrect." : err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <h2 className="text-lg font-bold sm:col-span-2">{profile.has_password ? "Change password" : "Set a password"}</h2>
        {profile.has_password && (
          <TextField
            className="sm:col-span-2"
            label="Current password"
            name="current_password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        )}
        <TextField
          label="New password"
          name="new_password"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        />
        <TextField
          label="Confirm new password"
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" variant="secondary" loading={busy}>
            {profile.has_password ? "Change password" : "Set password"}
          </Button>
          {saved && <Alert tone="success">{saved}</Alert>}
          <ErrorAlert error={error} />
        </div>
      </form>
    </Card>
  );
}
