import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { PasswordLoginForm } from "@/features/auth/components/PasswordLoginForm";
import { SocialLogin } from "@/features/auth/components/SocialLogin";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";
import { safeRedirect } from "@/lib/validation";

/** Why Google sign-in sent the user back here (set by the server's Google sign-in). */
const GOOGLE_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled. Please try again.",
  expired: "That Google sign-in has expired. Please try again.",
  disabled: "This account is disabled. Please contact support.",
  signup_off: "Sign-up with Google is turned off right now. Please sign up with your email.",
  failed: "Google sign-in didn't work. Please try again.",
};

/** One login for Pet Parents and businesses: Google or email + password (Frappe's own login). */
export default function LoginPage() {
  usePageTitle("Log in");
  const [params] = useSearchParams();
  // `next` (ours) or `redirect-to` (Frappe's own login links, e.g. from /app).
  const requested = params.get("next") || params.get("redirect-to");
  const next = safeRedirect(requested);
  const google = params.get("google");
  const googleError = google ? (GOOGLE_ERRORS[google] ?? GOOGLE_ERRORS.failed) : null;

  return (
    <AuthShell title="Welcome back" subtitle="Log in to your account.">
      {googleError && (
        <div className="mb-5">
          <ErrorAlert error={googleError} />
        </div>
      )}
      <SocialLogin redirectTo={next} />
      <PasswordLoginForm
        onSuccess={({ deskUser, homePage }) =>
          // Staff (Desk users) go to Desk unless a specific page was requested.
          hardNavigate(deskUser && !requested ? homePage || "/app" : next)
        }
      />
      <p className="mt-8 text-center text-[15px] text-ink-muted">
        New here?{" "}
        <Link to="/signup" className="font-semibold text-brand-text hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
