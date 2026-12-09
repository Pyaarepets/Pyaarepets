import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, TextField } from "@/components/ui";
import { useSendOtp, useVerifyOtp, type OtpPurpose, type VerifyOtpResult } from "@/features/auth/api";
import { isValidEmail, isValidOtp } from "@/lib/validation";

export type OtpStep = "email" | "code";

type Props = {
  purpose: OtpPurpose;
  onVerified: (result: VerifyOtpResult, email: string) => void;
  /** Lets the page change its title per step ("Check your email" on the code step). */
  onStepChange?: (step: OtpStep) => void;
  /** Shown under an error on the email step, e.g. a "Create an account" link. */
  footer?: ReactNode;
  /** Button text on the email step (default "Continue"); the code step says "Verify". */
  submitLabel?: string;
};

const countdown = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Email → emailed 6-digit code. Used by /signup (purpose=signup) and /forgot-password (purpose=reset). */
export function OtpForm({ purpose, onVerified, onStepChange, footer, submitLabel = "Continue" }: Props) {
  const [step, setStep] = useState<OtpStep>("email");
  const [emailInput, setEmailInput] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);
  const { call: sendOtp } = useSendOtp();
  const { call: verifyOtp } = useVerifyOtp();

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === "code") otpRef.current?.focus();
  }, [step]);

  function goTo(next: OtpStep) {
    setStep(next);
    onStepChange?.(next);
  }

  function clearErrors() {
    setFieldError(null);
    setApiError(null);
  }

  async function requestOtp(target: string) {
    setBusy(true);
    clearErrors();
    try {
      const res = await sendOtp({ email: target, purpose });
      setEmail(res.email);
      setResendIn(res.resend_after);
      goTo("code");
    } catch (e) {
      setApiError(e);
    } finally {
      setBusy(false);
    }
  }

  function onSubmitEmail(e: FormEvent) {
    e.preventDefault();
    const value = emailInput.trim().toLowerCase();
    if (!isValidEmail(value)) {
      setFieldError("Enter a valid email address.");
      return;
    }
    void requestOtp(value);
  }

  async function onSubmitCode(e: FormEvent) {
    e.preventDefault();
    if (!isValidOtp(otp)) {
      setFieldError("Enter the code from the email.");
      return;
    }
    setBusy(true);
    clearErrors();
    try {
      onVerified(await verifyOtp({ email, otp }), email);
    } catch (err) {
      setApiError(err);
      setOtp("");
      otpRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  if (step === "email") {
    return (
      <form onSubmit={onSubmitEmail} noValidate className="space-y-5">
        <TextField
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={emailInput}
          onChange={(e) => {
            setEmailInput(e.target.value);
            clearErrors();
          }}
          error={fieldError}
          autoFocus
        />
        <ErrorAlert error={apiError} />
        {apiError ? footer : null}
        <Button type="submit" full loading={busy}>
          {submitLabel}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmitCode} noValidate className="space-y-5">
      <p className="text-[15px] text-ink">
        Enter the 6-digit code we sent to <span className="break-all font-semibold text-ink">{email}</span>.{" "}
        <button
          type="button"
          className="font-medium text-brand-text underline-offset-2 hover:underline"
          onClick={() => {
            setOtp("");
            clearErrors();
            goTo("email");
          }}
        >
          Change
        </button>
      </p>
      <TextField
        ref={otpRef}
        label="Code"
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        className="[&_input]:text-center [&_input]:text-xl [&_input]:tracking-[0.5em]"
        value={otp}
        onChange={(e) => {
          setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
          clearErrors();
        }}
        error={fieldError}
      />
      <ErrorAlert error={apiError} />
      <Button type="submit" full loading={busy}>
        Verify
      </Button>
      <p className="text-center text-sm text-ink-muted">
        Didn&apos;t get it?{" "}
        {resendIn > 0 ? (
          <>Resend code in {countdown(resendIn)}</>
        ) : (
          <button
            type="button"
            className="font-medium text-brand-text hover:underline"
            disabled={busy}
            onClick={() => requestOtp(email)}
          >
            Resend code
          </button>
        )}
      </p>
    </form>
  );
}
