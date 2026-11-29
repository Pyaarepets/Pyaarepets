import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, TextField } from "@/components/ui";
import { useCompleteSignup } from "@/features/auth/api";
import { toFrappeError } from "@/lib/errors";
import type { SignupTicket } from "@/features/auth/signup-ticket";
import { cleanFullName, isValidFullName, normalizeIndianMobile, withoutKey } from "@/lib/validation";

export function SignupDetailsForm({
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
  const { call: completeSignup } = useCompleteSignup();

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
        accept_terms: accept ? 1 : 0,
      });
      onDone();
    } catch (err) {
      const fe = toFrappeError(err);
      if (fe.status === 401) {
        onRestart(); // ticket expired: verify the email again
        return;
      }
      setFormError(fe.message);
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
            <Link to="/terms" className="font-medium text-brand-700 underline" target="_blank">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-medium text-brand-700 underline" target="_blank">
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
