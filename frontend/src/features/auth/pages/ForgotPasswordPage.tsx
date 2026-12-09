import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { Alert, Button } from "@/components/ui";
import { NewPasswordForm } from "@/features/auth/components/NewPasswordForm";
import { OtpForm, type OtpStep } from "@/features/auth/components/OtpForm";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

const TITLES: Record<OtpStep | "password" | "done", [string, string?]> = {
  email: ["Forgot your password?", "Enter the email you signed up with. We'll send you a 6-digit code."],
  code: ["Check your email"],
  password: ["Set a new password"],
  done: ["Password changed"],
};

/** Forgot password: email → 6-digit code → new password (Frappe's update_password), then logged in. */
export default function ForgotPasswordPage() {
  usePageTitle("Forgot password");
  const [step, setStep] = useState<OtpStep | "password" | "done">("email");
  const [resetKey, setResetKey] = useState("");
  const [next, setNext] = useState("/home");
  const [title, subtitle] = TITLES[step];

  return (
    <AuthShell title={title} subtitle={subtitle}>
      {step === "email" || step === "code" ? (
        <OtpForm
          purpose="reset"
          onStepChange={setStep}
          onVerified={(result) => {
            if (result.status !== "reset_allowed") return;
            setResetKey(result.reset_key);
            setStep("password");
          }}
          submitLabel="Send code"
        />
      ) : step === "password" ? (
        <NewPasswordForm
          resetKey={resetKey}
          onDone={(url) => {
            setNext(url);
            setStep("done");
          }}
        />
      ) : (
        <div className="space-y-5">
          <Alert tone="success">Password changed. You're now logged in.</Alert>
          <Button full onClick={() => hardNavigate(next)}>
            Continue
          </Button>
        </div>
      )}
      {step !== "done" && (
        <Link to="/sign-in" className="mt-6 inline-block font-semibold text-brand-text">
          Back to log in
        </Link>
      )}
    </AuthShell>
  );
}
