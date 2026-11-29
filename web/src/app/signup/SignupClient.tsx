"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { OtpForm } from "@/components/OtpForm";
import { Alert, Button, TextField } from "@/components/ui";
import { completeSignup } from "@/lib/api";
import { FrappeError } from "@/lib/frappe";
import { clearSignupTicket, loadSignupTicket, saveSignupTicket, type SignupTicket } from "@/lib/signup-ticket";
import { cleanFullName, isValidFullName, normalizeIndianMobile, safeRedirect, withoutKey } from "@/lib/validation";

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
      <AuthShell title="Create your Pet Parent account" subtitle="Start with your email. We'll send you a 6-digit code.">
        <OtpForm
          purpose="signup"
          submitLabel="Verify email"
          onVerified={(result, email) => {
            if (result.status !== "signup_required") return;
            saveSignupTicket(result.signup_token, email, result.expires_in);
            setTicket(loadSignupTicket());
          }}
          footer={
            <p className="text-sm text-ink-500">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-brand-700 hover:underline">
                Log in
              </Link>
            </p>
          }
        />
        <p className="mt-6 text-sm text-ink-500">
          Are you a pet-care business? Service Provider accounts are coming soon.
        </p>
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
    <AuthShell title="Tell us about you" subtitle="Just a few details to set up your Pet Parent account.">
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
  const [mobile, setMobile] = useState("");
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const normalizedMobile = normalizeIndianMobile(mobile);
    if (!isValidFullName(fullName)) errs.fullName = "Enter your full name (2–80 characters).";
    if (!normalizedMobile) errs.mobile = "Enter a valid 10-digit Indian mobile number.";
    if (!accept) errs.accept = "Please accept to continue.";
    setErrors(errs);
    if (Object.keys(errs).length || !normalizedMobile) return;

    setBusy(true);
    setFormError(null);
    try {
      await completeSignup({
        signup_token: ticket.token,
        full_name: cleanFullName(fullName),
        mobile_no: normalizedMobile,
        accept_terms: accept,
      });
      onDone();
    } catch (err) {
      if (err instanceof FrappeError && err.status === 401) {
        onRestart(); // ticket expired: verify the email again
        return;
      }
      setFormError(err instanceof FrappeError ? err.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-success/10 px-4 py-3 text-sm">
        <span className="min-w-0 break-all text-success">
          <span aria-hidden="true">✓ </span>
          {ticket.email} verified
        </span>
        <button type="button" onClick={onRestart} className="shrink-0 font-medium text-ink-500 hover:text-ink-700">
          Change
        </button>
      </div>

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
        label="Mobile number"
        name="mobile_no"
        prefix="+91"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="98765 43210"
        maxLength={14}
        value={mobile}
        onChange={(e) => {
          setMobile(e.target.value);
          setErrors((errs) => withoutKey(errs, "mobile"));
        }}
        error={errors.mobile}
        hint="Used by providers to reach you. Mobile verification is coming soon."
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
