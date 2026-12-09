import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/AuthShell";
import { Alert } from "@/components/ui";
import { NewPasswordForm } from "@/features/auth/components/NewPasswordForm";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

/** Frappe's own reset links (/update-password?key=…, e.g. sent from Desk) land here. */
export default function UpdatePasswordPage() {
  usePageTitle("New password");
  const key = useSearchParams()[0].get("key");

  return (
    <AuthShell title="Set a new password">
      {key ? (
        <NewPasswordForm resetKey={key} onDone={hardNavigate} />
      ) : (
        <Alert>This reset link is incomplete. Request a new code instead.</Alert>
      )}
      <Link to="/forgot-password" className="mt-6 inline-block font-semibold text-brand-text">
        Forgot password?
      </Link>
    </AuthShell>
  );
}
