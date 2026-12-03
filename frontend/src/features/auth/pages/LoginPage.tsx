import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { Tabs } from "@/components/ui";
import { OtpForm, type OtpStep } from "@/features/auth/components/OtpForm";
import { PasswordLoginForm } from "@/features/auth/components/PasswordLoginForm";
import { SocialLogin } from "@/features/auth/components/SocialLogin";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";
import { safeRedirect } from "@/lib/validation";

type Method = "email_otp" | "password";

const METHODS: { value: Method; label: string }[] = [
  { value: "email_otp", label: "Email code" },
  { value: "password", label: "Password" },
];

const SignupLink = () => (
  <Link to="/signup" className="font-semibold text-brand-text hover:underline">
    Create an account
  </Link>
);

/** One login for Pet Parents and businesses: email code, password (Frappe's login) or Google. */
export default function LoginPage() {
  usePageTitle("Log in");
  const [params] = useSearchParams();
  // `next` (ours) or `redirect-to` (Frappe's own login links, e.g. from /app).
  const requested = params.get("next") || params.get("redirect-to");
  const next = safeRedirect(requested);
  const [method, setMethod] = useState<Method>("email_otp");
  const [otpStep, setOtpStep] = useState<OtpStep>("email");
  const codeStep = method === "email_otp" && otpStep === "code";
  const goNext = () => hardNavigate(next);

  return (
    <AuthShell title={codeStep ? "Check your email" : "Welcome back"} subtitle={codeStep ? undefined : "Sign in to your account."}>
      <div className="mb-6">
        <Tabs label="Login method" tabs={METHODS} value={method} onChange={setMethod} />
      </div>
      {method === "email_otp" ? (
        <OtpForm
          purpose="login"
          onStepChange={setOtpStep}
          onVerified={(result) => result.status === "logged_in" && goNext()}
          footer={
            <p className="text-sm text-ink-muted">
              New to PyaarePets? <SignupLink />
            </p>
          }
        />
      ) : (
        <>
          <PasswordLoginForm
            onSuccess={({ deskUser, homePage }) =>
              // Staff (Desk users) go to Desk unless a specific page was requested.
              deskUser && !requested ? hardNavigate(homePage || "/app") : goNext()
            }
          />
          <Link to="/forgot-password" className="mt-3 inline-block text-sm font-semibold text-brand-text">
            Forgot password?
          </Link>
        </>
      )}
      <SocialLogin redirectTo={next} />
      <p className="mt-8 text-center text-[15px] text-ink-muted">
        New to PyaarePets? <SignupLink />
      </p>
    </AuthShell>
  );
}
