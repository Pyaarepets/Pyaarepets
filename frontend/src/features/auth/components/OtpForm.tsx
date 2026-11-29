import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSendOtp, useVerifyOtp, type OtpPurpose, type VerifyOtpResult } from "@/features/auth/api";
import { toFrappeError } from "@/lib/errors";
import { isValidEmail, isValidOtp } from "@/lib/validation";
import { Button, TextField } from "@/components/ui";

type Props = {
  purpose: OtpPurpose;
  submitLabel?: string;
  onVerified: (result: VerifyOtpResult, email: string) => void;
  /** Rendered under the email step's error, e.g. a "Sign up instead" link. */
  footer?: ReactNode;
};

/** Two-step email -> 6-digit code form. Used by /login (purpose=login) and /signup (purpose=signup). */
export function OtpForm({ purpose, submitLabel = "Continue", onVerified, footer }: Props) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [emailInput, setEmailInput] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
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

  async function requestOtp(target: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await sendOtp({ email: target, purpose });
      setEmail(res.email);
      setResendIn(res.resend_after);
      setStep("code");
    } catch (e) {
      setError(toFrappeError(e).message);
    } finally {
      setBusy(false);
    }
  }

  function onSubmitEmail(e: FormEvent) {
    e.preventDefault();
    const value = emailInput.trim().toLowerCase();
    if (!isValidEmail(value)) {
      setError("Enter a valid email address.");
      return;
    }
    void requestOtp(value);
  }

  async function onSubmitCode(e: FormEvent) {
    e.preventDefault();
    if (!isValidOtp(otp)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onVerified(await verifyOtp({ email, otp }), email);
    } catch (e) {
      setError(toFrappeError(e).message);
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
            setError(null);
          }}
          error={error}
          hint="We'll email you a 6-digit code."
          autoFocus
        />
        {error && footer}
        <Button type="submit" full loading={busy}>
          Email me a code
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmitCode} noValidate className="space-y-5">
      <p className="text-[15px] text-ink-700">
        Code sent to <span className="break-all font-semibold text-ink-900">{email}</span>{" "}
        <button
          type="button"
          className="font-medium text-brand-700 underline-offset-2 hover:underline"
          onClick={() => {
            setStep("email");
            setOtp("");
            setError(null);
          }}
        >
          Change
        </button>
      </p>
      <TextField
        ref={otpRef}
        label="6-digit code"
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        placeholder="••••••"
        className="[&_input]:text-center [&_input]:text-xl [&_input]:tracking-[0.5em]"
        value={otp}
        onChange={(e) => {
          setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
          setError(null);
        }}
        error={error}
        hint="Check your inbox and spam folder. The code expires in 5 minutes."
      />
      <Button type="submit" full loading={busy}>
        {submitLabel}
      </Button>
      <p className="text-center text-sm text-ink-500">
        {resendIn > 0 ? (
          <>Resend code in {resendIn}s</>
        ) : (
          <button
            type="button"
            className="font-medium text-brand-700 hover:underline"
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
