"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { OtpForm } from "@/components/OtpForm";
import { Alert, Button, TextField, cx } from "@/components/ui";
import { completeSignup, type AccountType } from "@/lib/api";
import { FrappeError } from "@/lib/frappe";
import { clearSignupTicket, loadSignupTicket, saveSignupTicket, type SignupTicket } from "@/lib/signup-ticket";
import { cleanFullName, formatMobileForDisplay, isValidEmail, isValidFullName, safeRedirect, withoutKey } from "@/lib/validation";

const ACCOUNT_TYPES: { value: AccountType; title: string; text: string; icon: string }[] = [
  { value: "Pet Parent", title: "Pet Parent", text: "Find and book care for my pets", icon: "🐾" },
  { value: "Service Provider", title: "Service Provider", text: "Grow my pet-care business", icon: "🏪" },
];

export function SignupClient() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeRedirect(params.get("next"));
  const [ticket, setTicket] = useState<SignupTicket | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTicket(loadSignupTicket());
    setReady(true);
  }, []);

  if (!ready) return null;

  if (!ticket) {
    return (
      <AuthShell title="Create your account" subtitle="Sign up with your mobile number. It takes less than a minute.">
        <OtpForm
          submitLabel="Verify mobile"
          onVerified={(result, mobile) => {
            if (result.status === "logged_in") {
              // Number already has an account: the user is now logged in.
              router.replace(next);
              router.refresh();
              return;
            }
            saveSignupTicket(result.signup_token, mobile, result.expires_in);
            setTicket(loadSignupTicket());
          }}
        />
        <p className="mt-8 text-center text-[15px] text-ink-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Tell us about you" subtitle="Just a few details to set up your account.">
      <DetailsForm
        ticket={ticket}
        onRestart={() => {
          clearSignupTicket();
          setTicket(null);
        }}
        onDone={() => {
          clearSignupTicket();
          router.replace(next);
          router.refresh();
        }}
      />
    </AuthShell>
  );
}

function DetailsForm({
  ticket,
  onRestart,
  onDone,
}: {
  ticket: SignupTicket;
  onRestart: () => void;
  onDone: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("Pet Parent");
  const [email, setEmail] = useState("");
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isValidFullName(fullName)) errs.fullName = "Enter your full name (2–80 characters).";
    if (email && !isValidEmail(email)) errs.email = "Enter a valid email or leave it empty.";
    if (!accept) errs.accept = "Please accept to continue.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setFormError(null);
    try {
      await completeSignup({
        signup_token: ticket.token,
        full_name: cleanFullName(fullName),
        account_type: accountType,
        email: email.trim().toLowerCase() || undefined,
        accept_terms: accept,
      });
      onDone();
    } catch (err) {
      if (err instanceof FrappeError && err.status === 401) {
        onRestart(); // ticket expired: verify again
        return;
      }
      setFormError(err instanceof FrappeError ? err.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="flex items-center justify-between rounded-xl bg-success/10 px-4 py-3 text-sm">
        <span className="text-success">
          <span aria-hidden="true">✓ </span>
          {formatMobileForDisplay(ticket.mobile)} verified
        </span>
        <button type="button" onClick={onRestart} className="font-medium text-ink-500 hover:text-ink-700">
          Change
        </button>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-700">I am a</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ACCOUNT_TYPES.map((t) => (
            <label
              key={t.value}
              className={cx(
                "flex cursor-pointer items-start gap-3 rounded-2xl border-2 bg-white p-4 transition",
                accountType === t.value ? "border-brand-500 bg-brand-50/60" : "border-ink-100 hover:border-ink-300",
              )}
            >
              <input
                type="radio"
                name="account_type"
                value={t.value}
                checked={accountType === t.value}
                onChange={() => setAccountType(t.value)}
                className="sr-only"
              />
              <span className="text-2xl" aria-hidden="true">
                {t.icon}
              </span>
              <span>
                <span className="block font-semibold text-ink-900">{t.title}</span>
                <span className="block text-sm text-ink-500">{t.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <TextField
        label="Full name"
        name="full_name"
        autoComplete="name"
        value={fullName}
        onChange={(e) => {
          setFullName(e.target.value);
          setErrors((errs) => withoutKey(errs, "fullName"));
        }}
        error={errors.fullName}
        placeholder="e.g. Asha Patel"
        autoFocus
      />

      <TextField
        label="Email (optional)"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setErrors((errs) => withoutKey(errs, "email"));
        }}
        error={errors.email}
        hint="Add it to also sign in with Google or a password."
        placeholder="you@example.com"
      />

      <div>
        <label className="flex items-start gap-3 text-sm text-ink-700">
          <input
            type="checkbox"
            name="accept_terms"
            checked={accept}
            onChange={(e) => {
              setAccept(e.target.checked);
              setErrors((errs) => withoutKey(errs, "accept"));
            }}
            className="mt-0.5 h-5 w-5 rounded accent-brand-500"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-medium text-brand-700 underline" target="_blank">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-brand-700 underline" target="_blank">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {errors.accept && <p className="mt-1.5 text-sm text-danger">{errors.accept}</p>}
      </div>

      {formError && <Alert>{formError}</Alert>}

      <Button type="submit" full loading={busy}>
        Create account
      </Button>
    </form>
  );
}
