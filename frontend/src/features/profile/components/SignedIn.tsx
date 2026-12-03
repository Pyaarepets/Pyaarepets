import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { AppShell } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Loading } from "@/components/ui";
import { useAccount } from "@/features/profile/api";

/** Layout route for signed-in pages: guests go to /sign-in, business-only accounts to /business. */
export function SignedIn() {
  const { pathname, search } = useLocation();
  const { currentUser, isLoading } = useFrappeAuth();
  const { data: account, error } = useAccount(!!currentUser);

  if (isLoading) return <Loading />;
  if (!currentUser) return <Navigate to={`/sign-in?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (error) return <ErrorAlert error={error} />;
  if (!account) return <Loading />;
  if (!account.is_pet_parent && !pathname.startsWith("/business") && !SHARED_PAGES.has(pathname)) {
    return <Navigate to="/business" replace />;
  }
  return (
    <AppShell account={account}>
      <Outlet />
    </AppShell>
  );
}

/** Pages every account type uses. */
const SHARED_PAGES = new Set(["/account", "/notifications", "/help"]);
