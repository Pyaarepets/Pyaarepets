"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { OtpForm } from "@/components/OtpForm";
import { PasswordLoginForm } from "@/components/PasswordLoginForm";
import { SocialLogin } from "@/components/SocialLogin";
import { cx } from "@/components/ui";
import { saveSignupTicket } from "@/lib/signup-ticket";
import { safeRedirect } from "@/lib/validation";

export function LoginClient() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeRedirect(params.get("next"));
  const [method, setMethod] = useState<"otp" | "password">("otp");

  const goNext = () => {
    router.replace(next);
    router.refresh();
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to book and manage pet care.">
      <div role="tablist" aria-label="Login method" className="mb-6 grid grid-cols-2 rounded-xl bg-ink-100/60 p-1">
        {(
          [
            ["otp", "Mobile OTP"],
            ["password", "Email & password"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={method === key}
            onClick={() => setMethod(key)}
            className={cx(
              "h-10 rounded-lg text-sm font-semibold transition",
              method === key ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-700",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {method === "otp" ? (
        <OtpForm
          submitLabel="Verify & log in"
          onVerified={(result, mobile) => {
            if (result.status === "logged_in") return goNext();
            saveSignupTicket(result.signup_token, mobile, result.expires_in);
            router.push(`/signup?next=${encodeURIComponent(next)}`);
          }}
        />
      ) : (
        <PasswordLoginForm onSuccess={goNext} />
      )}

      <SocialLogin redirectTo={next} />

      <p className="mt-8 text-center text-[15px] text-ink-500">
        New to PyaarePets?{" "}
        <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
