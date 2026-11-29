"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { sendOtp, verifyOtp, type VerifyOtpResult } from "@/lib/api";
import { FrappeError } from "@/lib/frappe";
import { formatMobileForDisplay, isValidOtp, normalizeIndianMobile } from "@/lib/validation";
import { Alert, Button, TextField } from "./ui";

type Props = {
  submitLabel?: string;
  onVerified: (result: VerifyOtpResult, mobile: string) => void;
};

/** Two-step mobile number -> 6-digit OTP form. Used by both /login and /signup. */
export function OtpForm({ submitLabel = "Continue", onVerified }: Props) {
  const [step, setStep] = useState<"mobile" | "code">("mobile");
  const [mobileInput, setMobileInput] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);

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
      const res = await sendOtp(target);
      setMobile(res.mobile_no);
      setResendIn(res.resend_after);
      setStep("code");
    } catch (e) {
      setError(e instanceof FrappeError ? e.message : "Could not send OTP.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmitMobile(e: FormEvent) {
    e.preventDefault();
    const normalized = normalizeIndianMobile(mobileInput);
    if (!normalized) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    void requestOtp(normalized);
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
      const result = await verifyOtp(mobile, otp);
      onVerified(result, mobile);
    } catch (e) {
      setError(e instanceof FrappeError ? e.message : "Could not verify OTP.");
      setOtp("");
      otpRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  if (step === "mobile") {
    return (
      <form onSubmit={onSubmitMobile} noValidate className="space-y-5">
        <TextField
          label="Mobile number"
          prefix="+91"
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="98765 43210"
          maxLength={14}
          value={mobileInput}
          onChange={(e) => {
            setMobileInput(e.target.value);
            setError(null);
          }}
          error={error}
          hint="We'll send a 6-digit code by SMS."
          autoFocus
        />
        <Button type="submit" full loading={busy}>
          Get OTP
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmitCode} noValidate className="space-y-5">
      <p className="text-[15px] text-ink-700">
        Code sent to <span className="font-semibold text-ink-900">{formatMobileForDisplay(mobile)}</span>{" "}
        <button
          type="button"
          className="font-medium text-brand-700 underline-offset-2 hover:underline"
          onClick={() => {
            setStep("mobile");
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
            onClick={() => requestOtp(mobile)}
          >
            Resend code
          </button>
        )}
      </p>
      {process.env.NODE_ENV !== "production" && (
        <Alert tone="info">
          Development mode: no SMS gateway is configured yet. The code is printed in the Frappe server log.
        </Alert>
      )}
    </form>
  );
}
