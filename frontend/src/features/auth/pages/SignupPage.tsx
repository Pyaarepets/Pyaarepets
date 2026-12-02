import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { OtpForm, type OtpStep } from "@/features/auth/components/OtpForm";
import { SignupDetailsForm } from "@/features/auth/components/SignupDetailsForm";
import { hardNavigate } from "@/lib/navigation";
import { clearSignupTicket, loadSignupTicket, saveSignupTicket, type SignupTicket } from "@/features/auth/signup-ticket";
import { usePageTitle } from "@/lib/usePageTitle";
import { safeRedirect } from "@/lib/validation";

export default function SignupPage() {
  usePageTitle("Create account");
  const [params] = useSearchParams();
  const next = safeRedirect(params.get("next"));
  const [ticket, setTicket] = useState<SignupTicket | null>(() => loadSignupTicket());
  const [otpStep, setOtpStep] = useState<OtpStep>("email");

  if (!ticket) {
    return (
      <AuthShell
        title={otpStep === "code" ? "Check your email" : "Create your account"}
        subtitle={otpStep === "code" ? undefined : "Sign up with your email."}
      >
        <OtpForm
          purpose="signup"
          onStepChange={setOtpStep}
          onVerified={(result, email) => {
            if (result.status !== "signup_required") return;
            saveSignupTicket(result.signup_token, email, result.expires_in);
            setTicket(loadSignupTicket());
          }}
          footer={
            <p className="text-sm text-ink-muted">
              Already have an account?{" "}
              <Link to="/sign-in" className="font-semibold text-brand-text hover:underline">
                Log in
              </Link>
            </p>
          }
        />
        <p className="mt-6 text-sm text-ink-muted">
          Are you a pet-care business? Service Provider accounts are coming soon.
        </p>
        <p className="mt-8 text-center text-[15px] text-ink-muted">
          Already have an account?{" "}
          <Link to="/sign-in" className="font-semibold text-brand-text hover:underline">
            Log in
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account">
      <SignupDetailsForm
        ticket={ticket}
        onRestart={() => {
          clearSignupTicket();
          setTicket(null);
          setOtpStep("email");
        }}
        onDone={() => {
          clearSignupTicket();
          hardNavigate(next);
        }}
      />
    </AuthShell>
  );
}
