import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ContactFields } from "@/components/ContactFields";
import { cleanContact, contactErrors, contactFromProfile, type Contact } from "@/lib/contact";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, ChipGroup, TextField } from "@/components/ui";
import { ACCOUNT_TYPES, useCompleteSignup, type AccountType } from "@/features/auth/api";
import type { SignupTicket } from "@/features/auth/signup-ticket";
import { useCompleteSetup } from "@/features/profile/api";
import { toFrappeError } from "@/lib/errors";
import { cleanFullName, isValidFullName, MIN_PASSWORD_LENGTH, passwordError, withoutKey } from "@/lib/validation";

type Props = {
  /** Email sign-up: the verified email's ticket; asks for a password. Without it: Google sign-up. */
  ticket?: SignupTicket;
  /** Google sign-up: the name from the Google account. */
  defaultName?: string;
  onRestart?: () => void;
  onDone: (accountType: AccountType) => void;
};

/**
 * "Almost done": account type, name and the Terms checkbox; email sign-up also asks for a password and,
 * for a Pet Parent, an optional mobile and address.
 */
export function SignupDetailsForm({ ticket, defaultName = "", onRestart, onDone }: Props) {
  const [accountType, setAccountType] = useState<AccountType>("Pet Parent");
  const [fullName, setFullName] = useState(defaultName);
  const [contact, setContact] = useState<Contact>(() => contactFromProfile());
  const [password, setPassword] = useState("");
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const { call: completeSignup } = useCompleteSignup();
  const { call: completeSetup } = useCompleteSetup();
  const clear = (key: string) => setErrors((errs) => withoutKey(errs, key));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const askContact = ticket && accountType === "Pet Parent";
    const errs: Record<string, string> = askContact ? { ...contactErrors(contact) } : {};
    if (!isValidFullName(fullName)) errs.fullName = "Enter your full name (2–80 characters).";
    const weak = ticket && passwordError(password);
    if (weak) errs.password = weak;
    if (!accept) errs.accept = "Please accept to continue.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setApiError(null);
    const values = { full_name: cleanFullName(fullName), account_type: accountType };
    try {
      await (ticket ? completeSignup({
            ...values,
            ...(askContact ? filled(cleanContact(contact)) : {}),
            signup_token: ticket.token,
            password,
          }) : completeSetup(values));
      onDone(accountType);
    } catch (err) {
      if (ticket && toFrappeError(err).status === 401) {
        onRestart?.(); // ticket expired: verify the email again
        return;
      }
      setApiError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {ticket && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-success-tint px-4 py-3 text-sm">
          <span className="min-w-0 break-all text-success">
            <span aria-hidden="true">✓ </span>
            {ticket.email} verified
          </span>
          <button type="button" onClick={onRestart} className="shrink-0 font-medium text-ink-muted hover:text-ink">
            Change
          </button>
        </div>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">I am a</p>
        <ChipGroup label="I am a" options={ACCOUNT_TYPES} value={accountType} onChange={setAccountType} />
      </div>

      <TextField
        label="Full name"
        name="full_name"
        autoComplete="name"
        value={fullName}
        onChange={(e) => (setFullName(e.target.value), clear("fullName"))}
        error={errors.fullName}
        placeholder="e.g. Asha Patel"
        autoFocus
      />

      {ticket && (
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => (setPassword(e.target.value), clear("password"))}
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        />
      )}

      {ticket && accountType === "Pet Parent" && (
        <fieldset className="space-y-5">
          <legend className="mb-4 text-sm font-semibold text-ink">
            Contact and address <span className="font-normal text-ink-muted">(optional)</span>
          </legend>
          <ContactFields
            value={contact}
            errors={errors}
            onChange={(field, value) => (setContact((c) => ({ ...c, [field]: value })), clear(field))}
          />
        </fieldset>
      )}

      <div>
        <label className="flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            name="accept_terms"
            checked={accept}
            onChange={(e) => (setAccept(e.target.checked), clear("accept"))}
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

/** Only the contact fields that were filled in. */
const filled = (contact: Contact) => Object.fromEntries(Object.entries(contact).filter(([, value]) => value));
