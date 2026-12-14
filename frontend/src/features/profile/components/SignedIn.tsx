import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { AppShell } from "@/components/AppShell";
import { AuthShell } from "@/components/AuthShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Loading } from "@/components/ui";
import { SignupDetailsForm } from "@/features/auth/components/SignupDetailsForm";
import { useUnreadChats } from "@/features/chat/api";
import { ChatAlerts } from "@/features/chat/components/ChatAlerts";
import { useAccount } from "@/features/profile/api";
import { hardNavigate } from "@/lib/navigation";

/**
 * Layout route for signed-in pages: guests go to /sign-in, new Google users finish sign-up first,
 * business-only accounts go to /business.
 */
export function SignedIn() {
  const { pathname, search } = useLocation();
  const { currentUser, isLoading } = useFrappeAuth();
  const { data: account, error } = useAccount(!!currentUser);
  const unreadChats = useUnreadChats();

  if (isLoading) return <Loading />;
  if (!currentUser) return <Navigate to={`/sign-in?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (error) return <ErrorAlert error={error} />;
  if (!account) return <Loading />;
  if (account.needs_setup) {
    return (
      <AuthShell title="Almost done" subtitle={`Signed in as ${account.user}`}>
        <SignupDetailsForm
          defaultName={account.full_name ?? ""}
          // Pet Parents continue to the page they opened; businesses start with their application.
          onDone={(type) => hardNavigate(type === "Service Provider" ? "/business" : pathname + search)} />
      </AuthShell>
    );
  }
  const shared = SHARED_PAGES.has(pathname) || pathname.startsWith("/chats");
  if (!account.is_pet_parent && !pathname.startsWith("/business") && !shared) {
    return <Navigate to="/business" replace />;
  }
  return (
    <AppShell account={account} badges={{ "/chats": unreadChats }}>
      <ChatAlerts />
      <Outlet />
    </AppShell>
  );
}

/** Pages every account type uses (and every /chats page). */
const SHARED_PAGES = new Set(["/account", "/notifications", "/help"]);
