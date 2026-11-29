"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Logo } from "@/components/Logo";
import { Alert, Button, Card, Spinner, TextField, cx } from "@/components/ui";
import {
  LANGUAGES,
  getMyProfile,
  logout,
  setPassword,
  updateMyProfile,
  type LanguageCode,
  type Profile,
  type ProfileChanges,
} from "@/lib/api";
import { FrappeError } from "@/lib/frappe";
import {
  cleanFullName,
  formatMobileForDisplay,
  isValidFullName,
  isValidPincode,
  normalizeIndianMobile,
  withoutKey,
} from "@/lib/validation";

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

function VerifiedTag({ verified, soon }: { verified: boolean; soon?: boolean }) {
  return verified ? (
    <span className="text-success">· Verified</span>
  ) : (
    <span className="text-ink-500">· Not verified{soon ? " (coming soon)" : ""}</span>
  );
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
          <span className="rounded-full bg-brand-100 px-3 py-1 font-semibold text-brand-800">Pet Parent</span>
          <span className="rounded-full bg-ink-100/70 px-3 py-1 text-ink-700">ID {profile.name}</span>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-ink-700">
          <li className="break-all">
            {profile.email} <VerifiedTag verified={profile.email_verified} />
          </li>
          <li>
            {formatMobileForDisplay(profile.mobile_no)} <VerifiedTag verified={profile.mobile_verified} soon />
          </li>
        </ul>
      </div>
    </Card>
  );
}

function DetailsCard({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [form, setForm] = useState({
    full_name: profile.full_name,
    mobile_no: profile.mobile_no.replace(/^\+91/, ""),
    preferred_language: (profile.preferred_language ?? "en") as LanguageCode,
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
    const mobile = normalizeIndianMobile(form.mobile_no);
    if (!isValidFullName(form.full_name)) errs.full_name = "Enter your full name (2–80 characters).";
    if (!mobile) errs.mobile_no = "Enter a valid 10-digit Indian mobile number.";
    if (form.pincode && !isValidPincode(form.pincode)) errs.pincode = "Enter a valid 6-digit pincode.";
    setErrors(errs);
    if (Object.keys(errs).length || !mobile) return;

    const changes: ProfileChanges = {};
    const fullName = cleanFullName(form.full_name);
    if (fullName !== profile.full_name) changes.full_name = fullName;
    if (mobile !== profile.mobile_no) changes.mobile_no = mobile;
    if (form.preferred_language !== (profile.preferred_language ?? "en")) changes.preferred_language = form.preferred_language;
    if (form.address.trim() !== (profile.address ?? "")) changes.address = form.address.trim();
    if (form.city.trim() !== (profile.city ?? "")) changes.city = form.city.trim();
    if (form.pincode.trim() !== (profile.pincode ?? "")) changes.pincode = form.pincode.trim();

    if (!Object.keys(changes).length) {
      setStatus({ tone: "success", text: "Nothing to update." });
      return;
    }

    setBusy(true);
    try {
      onSaved(await updateMyProfile(changes));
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
          value={profile.email}
          readOnly
          disabled
          hint="Your verified login email. It can't be changed here."
        />
        <TextField
          label="Mobile number"
          name="mobile_no"
          prefix="+91"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={14}
          value={form.mobile_no}
          onChange={(e) => set("mobile_no")(e.target.value)}
          error={errors.mobile_no}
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
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <TextField
          label="City"
          name="city"
          autoComplete="address-level2"
          value={form.city}
          onChange={(e) => set("city")(e.target.value)}
        />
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

function SignInMethods({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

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
          {status && <Alert tone={status.tone}>{status.text}</Alert>}
        </div>
      </form>
    </Card>
  );
}
