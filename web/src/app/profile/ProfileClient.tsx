"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Logo } from "@/components/Logo";
import { Alert, Button, Card, Spinner, TextField, cx } from "@/components/ui";
import { getMyProfile, logout, setPassword, updateMyProfile, type Language, type Profile } from "@/lib/api";
import { FrappeError } from "@/lib/frappe";
import {
  cleanFullName,
  formatMobileForDisplay,
  isValidEmail,
  isValidFullName,
  isValidPincode,
  withoutKey,
} from "@/lib/validation";

const LANGUAGES: Language[] = ["English", "Hindi", "Gujarati"];

export function ProfileClient() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setProfile(await getMyProfile());
    } catch (e) {
      if (e instanceof FrappeError && (e.status === 401 || e.status === 403)) {
        router.replace("/login?next=/profile");
        return;
      }
      setLoadError(e instanceof FrappeError ? e.message : "Could not load your profile.");
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onLogout() {
    try {
      await logout();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo />
          <Button variant="secondary" className="h-10 px-4 text-sm" onClick={onLogout}>
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        {loadError && <Alert>{loadError}</Alert>}
        {!profile && !loadError && (
          <div className="flex items-center gap-3 py-20 text-ink-500" role="status">
            <Spinner /> Loading your profile…
          </div>
        )}
        {profile && (
          <>
            <ProfileHeader profile={profile} />
            <DetailsCard profile={profile} onSaved={setProfile} />
            <SignInMethods profile={profile} onChanged={load} />
          </>
        )}
      </main>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function ProfileHeader({ profile }: { profile: Profile }) {
  return (
    <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand-500 text-2xl font-bold text-white">
        {initials(profile.full_name)}
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-tight">{profile.full_name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-brand-100 px-3 py-1 font-semibold text-brand-800">{profile.account_type}</span>
          <span className="rounded-full bg-ink-100/70 px-3 py-1 text-ink-700">
            {formatMobileForDisplay(profile.mobile_no)} <span className="text-success">· Verified</span>
          </span>
        </div>
      </div>
    </Card>
  );
}

function DetailsCard({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [form, setForm] = useState({
    full_name: profile.full_name,
    email: profile.email ?? "",
    preferred_language: (profile.preferred_language ?? "English") as Language,
    address: profile.address ?? "",
    city: profile.city ?? "",
    pincode: profile.pincode ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((errs) => withoutKey(errs, k));
    setStatus(null);
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isValidFullName(form.full_name)) errs.full_name = "Enter your full name (2–80 characters).";
    if (form.email && !isValidEmail(form.email)) errs.email = "Enter a valid email.";
    if (!form.email && profile.email) errs.email = "Email can't be removed once added.";
    if (form.pincode && !isValidPincode(form.pincode)) errs.pincode = "Enter a valid 6-digit pincode.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const changes: Parameters<typeof updateMyProfile>[0] = {};
    const fullName = cleanFullName(form.full_name);
    if (fullName !== profile.full_name) changes.full_name = fullName;
    if (form.preferred_language !== (profile.preferred_language ?? "English"))
      changes.preferred_language = form.preferred_language;
    if (form.address.trim() !== (profile.address ?? "")) changes.address = form.address.trim();
    if (form.city.trim() !== (profile.city ?? "")) changes.city = form.city.trim();
    if (form.pincode.trim() !== (profile.pincode ?? "")) changes.pincode = form.pincode.trim();
    const email = form.email.trim().toLowerCase();
    if (email && email !== (profile.email ?? "")) changes.email = email;

    if (!Object.keys(changes).length) {
      setStatus({ tone: "success", text: "Nothing to update." });
      return;
    }

    setBusy(true);
    try {
      const updated = await updateMyProfile(changes);
      onSaved(updated);
      setStatus({ tone: "success", text: "Profile saved." });
    } catch (err) {
      setStatus({ tone: "error", text: err instanceof FrappeError ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">Personal details</h2>
      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-5 sm:grid-cols-2">
        <TextField
          className="sm:col-span-2"
          label="Full name"
          name="full_name"
          autoComplete="name"
          value={form.full_name}
          onChange={(e) => set("full_name")(e.target.value)}
          error={errors.full_name}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => set("email")(e.target.value)}
          error={errors.email}
          hint="Also used to sign in with Google or a password."
        />
        <div>
          <label htmlFor="preferred_language" className="mb-1.5 block text-sm font-medium text-ink-700">
            Preferred language
          </label>
          <select
            id="preferred_language"
            name="preferred_language"
            value={form.preferred_language}
            onChange={(e) => set("preferred_language")(e.target.value)}
            className="h-12 w-full rounded-xl border border-ink-100 bg-white px-3 text-[15px] outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15"
          >
            {LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address" className="mb-1.5 block text-sm font-medium text-ink-700">
            Address
          </label>
          <textarea
            id="address"
            name="address"
            rows={2}
            maxLength={500}
            autoComplete="street-address"
            value={form.address}
            onChange={(e) => set("address")(e.target.value)}
            className="w-full rounded-xl border border-ink-100 bg-white px-3.5 py-3 text-[15px] outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15"
          />
        </div>
        <TextField
          label="City"
          name="city"
          autoComplete="address-level2"
          value={form.city}
          onChange={(e) => set("city")(e.target.value)}
        />
        <TextField
          label="Pincode"
          name="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={form.pincode}
          onChange={(e) => set("pincode")(e.target.value.replace(/\D/g, ""))}
          error={errors.pincode}
        />
        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" loading={busy} className="sm:w-auto">
            Save changes
          </Button>
          {status && <Alert tone={status.tone}>{status.text}</Alert>}
        </div>
      </form>
    </Card>
  );
}

function MethodRow({ title, enabled, detail }: { title: string; enabled: boolean; detail: string }) {
  return (
    <li className="flex items-start justify-between gap-4 py-4">
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-ink-500">{detail}</p>
      </div>
      <span
        className={cx(
          "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
          enabled ? "bg-success/10 text-success" : "bg-ink-100 text-ink-500",
        )}
      >
        {enabled ? "On" : "Off"}
      </span>
    </li>
  );
}

function SignInMethods({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const hasEmail = profile.login_methods.google;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setStatus({ tone: "error", text: "Use at least 8 characters." });
    if (next !== confirm) return setStatus({ tone: "error", text: "Passwords don't match." });
    setBusy(true);
    try {
      await setPassword(next, profile.has_password ? current : undefined);
      setCurrent("");
      setNext("");
      setConfirm("");
      setStatus({ tone: "success", text: profile.has_password ? "Password changed." : "Password set." });
      onChanged();
    } catch (err) {
      setStatus({
        tone: "error",
        text:
          err instanceof FrappeError && err.status === 401
            ? "Current password is incorrect."
            : err instanceof FrappeError
              ? err.message
              : "Could not update password.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">Sign-in methods</h2>
      <ul className="mt-2 divide-y divide-ink-100">
        <MethodRow title="Mobile OTP" enabled detail={formatMobileForDisplay(profile.mobile_no)} />
        <MethodRow
          title="Google"
          enabled={hasEmail}
          detail={hasEmail ? `Use the Google account for ${profile.email}` : "Add an email above to enable"}
        />
        <MethodRow
          title="Email & password"
          enabled={profile.login_methods.email_password}
          detail={hasEmail ? (profile.has_password ? profile.email ?? "" : "Set a password below") : "Add an email above to enable"}
        />
      </ul>

      {hasEmail && (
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
            {status && <Alert tone={status.tone}>{status.text}</Alert>}
          </div>
        </form>
      )}
    </Card>
  );
}
