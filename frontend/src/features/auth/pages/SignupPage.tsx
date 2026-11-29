import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { OtpForm } from "@/features/auth/components/OtpForm";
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
              <Link to="/login" className="font-semibold text-brand-700 hover:underline">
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
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Tell us about you" subtitle="Just a few details to set up your Pet Parent account.">
      <SignupDetailsForm
        ticket={ticket}
        onRestart={() => {
          clearSignupTicket();
          setTicket(null);
        }}
        onDone={() => {
          clearSignupTicket();
          hardNavigate(next);
        }}
      />
    </AuthShell>
  );
}
