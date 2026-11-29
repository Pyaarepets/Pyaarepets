import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, TextField } from "@/components/ui";
import { useSetPassword, type Profile } from "@/features/profile/api";
import { cx } from "@/lib/cx";
import { toFrappeError } from "@/lib/errors";
import { formatMobileForDisplay } from "@/lib/validation";

function MethodRow({ title, state, detail }: { title: string; state: "on" | "off" | "soon"; detail: string }) {
  return (
    <li className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="break-all text-sm text-ink-500">{detail}</p>
      </div>
      <span
        className={cx(
          "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
          state === "on" ? "bg-success/10 text-success" : "bg-ink-100 text-ink-500",
        )}
      >
        {state === "on" ? "On" : state === "soon" ? "Coming soon" : "Off"}
      </span>
    </li>
  );
}

export function SignInMethods({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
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
    if (next.length < 8) return setError("Use at least 8 characters.");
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
      <h2 className="text-lg font-bold">Sign-in methods</h2>
      <ul className="mt-2 divide-y divide-ink-100">
        <MethodRow title="Email OTP" state="on" detail={profile.email} />
        <MethodRow title="Google" state="on" detail={`Use the Google account for ${profile.email}`} />
        <MethodRow
          title="Email & password"
          state={profile.login_methods.email_password ? "on" : "off"}
          detail={profile.has_password ? profile.email : "Set a password below"}
        />
        <MethodRow title="Mobile OTP" state="soon" detail={formatMobileForDisplay(profile.mobile_no)} />
      </ul>

      <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-4 border-t border-ink-100 pt-6 sm:grid-cols-2">
        <h3 className="font-semibold sm:col-span-2">{profile.has_password ? "Change password" : "Set a password"}</h3>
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
          hint="At least 8 characters."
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
