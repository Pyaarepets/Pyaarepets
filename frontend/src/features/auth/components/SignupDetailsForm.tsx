import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, ChipGroup, TextField } from "@/components/ui";
import { ACCOUNT_TYPES, useCompleteSignup, type AccountType } from "@/features/auth/api";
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
  onDone: (accountType: AccountType) => void;
}) {
  const [accountType, setAccountType] = useState<AccountType>("Pet Parent");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<unknown>(null);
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
    setApiError(null);
    try {
      await completeSignup({
        signup_token: ticket.token,
        full_name: cleanFullName(fullName),
        mobile_no: normalizedMobile,
        account_type: accountType,
      });
      onDone(accountType);
    } catch (err) {
      if (toFrappeError(err).status === 401) {
        onRestart(); // ticket expired: verify the email again
        return;
      }
      setApiError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-success-tint px-4 py-3 text-sm">
        <span className="min-w-0 break-all text-success">
          <span aria-hidden="true">✓ </span>
          {ticket.email} verified
        </span>
        <button type="button" onClick={onRestart} className="shrink-0 font-medium text-ink-muted hover:text-ink">
          Change
        </button>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">I am a</p>
        <ChipGroup label="I am a" options={ACCOUNT_TYPES} value={accountType} onChange={setAccountType} />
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
        hint="Used to reach you about enquiries."
      />

      <div>
        <label className="flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            name="accept_terms"
            checked={accept}
            onChange={(e) => {
              setAccept(e.target.checked);
              setErrors((errs) => withoutKey(errs, "accept"));
            }}
            className="mt-0.5 h-5 w-5 rounded accent-brand"
          />
          <span>
            I agree to the{" "}
            <Link to="/terms" className="font-medium text-brand-text underline" target="_blank">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-medium text-brand-text underline" target="_blank">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {errors.accept && <p className="mt-1.5 text-sm text-danger">{errors.accept}</p>}
      </div>

      <ErrorAlert error={apiError} />

      <Button type="submit" full loading={busy}>
        Create account
      </Button>
    </form>
  );
}
