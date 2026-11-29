import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { OtpForm, type OtpStep } from "@/features/auth/components/OtpForm";
import { PasswordLoginForm } from "@/features/auth/components/PasswordLoginForm";
import { SocialLogin } from "@/features/auth/components/SocialLogin";
import { Alert } from "@/components/ui";
import { cx } from "@/lib/cx";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";
import { safeRedirect } from "@/lib/validation";

type AccountKind = "pet_parent" | "service_provider";
type Method = "email_otp" | "mobile_otp" | "password";

const METHODS: { key: Method; label: string; soon?: boolean }[] = [
  { key: "email_otp", label: "Email OTP" },
  { key: "mobile_otp", label: "Mobile OTP", soon: true },
  { key: "password", label: "Password" },
];

function SoonBadge() {
  return (
    <span className="ml-1.5 rounded-full bg-ink-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
      Soon
    </span>
  );
}

export default function LoginPage() {
  usePageTitle("Log in");
  const [params] = useSearchParams();
  // `next` (ours) or `redirect-to` (Frappe's own login links, e.g. from /app).
  const requested = params.get("next") || params.get("redirect-to");
  const next = safeRedirect(requested);
  const [kind, setKind] = useState<AccountKind>("pet_parent");
  const [method, setMethod] = useState<Method>("email_otp");
  const [otpStep, setOtpStep] = useState<OtpStep>("email");
  const codeStep = method === "email_otp" && otpStep === "code";

  const goNext = () => hardNavigate(next);

  return (
    <AuthShell title={codeStep ? "Check your email" : "Welcome back"} subtitle={codeStep ? undefined : "Sign in to your account."}>
      <div role="radiogroup" aria-label="I am a" className="mb-6 grid grid-cols-2 gap-3">
        {(
          [
            ["pet_parent", "Pet Parent", "🐾"],
            ["service_provider", "Service Provider", "🏪"],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={kind === key}
            onClick={() => setKind(key)}
            className={cx(
              "flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-3 text-sm font-semibold transition",
              kind === key ? "border-brand-500 bg-brand-50/70 text-ink-900" : "border-ink-100 bg-white text-ink-500 hover:border-ink-300",
            )}
          >
            <span aria-hidden="true">{icon}</span>
            {label}
            {key === "service_provider" && <SoonBadge />}
          </button>
        ))}
      </div>

      {kind === "service_provider" ? (
        <Alert tone="info">
          Service Provider login is coming soon. We&apos;re building tools for groomers, vets, boarding and other
          pet-care businesses.
        </Alert>
      ) : (
        <>
          <div role="tablist" aria-label="Login method" className="mb-6 grid grid-cols-3 rounded-xl bg-ink-100/60 p-1">
            {METHODS.map((m) => (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={method === m.key}
                onClick={() => setMethod(m.key)}
                className={cx(
                  "flex h-10 items-center justify-center rounded-lg text-[13px] font-semibold transition sm:text-sm",
                  method === m.key ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-700",
                )}
              >
                {m.label}
                {m.soon && <SoonBadge />}
              </button>
            ))}
          </div>

          {method === "email_otp" && (
            <OtpForm
              purpose="login"
              onStepChange={setOtpStep}
              onVerified={(result) => {
                if (result.status === "logged_in") goNext();
              }}
              footer={
                <p className="text-sm text-ink-500">
                  New to PyaarePets?{" "}
                  <Link to="/signup" className="font-semibold text-brand-700 hover:underline">
                    Create an account
                  </Link>
                </p>
              }
            />
          )}
          {method === "mobile_otp" && (
            <Alert tone="info">
              Login with a mobile OTP is coming soon. For now, use <strong>Email OTP</strong>, your password or Google.
            </Alert>
          )}
          {method === "password" && (
            <PasswordLoginForm
              onSuccess={({ deskUser, homePage }) =>
                // Staff (Desk users) go to Desk unless a specific page was requested.
                deskUser && !requested ? hardNavigate(homePage || "/app") : goNext()
              }
            />
          )}

          <SocialLogin redirectTo={next} />

          <p className="mt-8 text-center text-[15px] text-ink-500">
            New to PyaarePets?{" "}
            <Link to="/signup" className="font-semibold text-brand-700 hover:underline">
              Create an account
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
