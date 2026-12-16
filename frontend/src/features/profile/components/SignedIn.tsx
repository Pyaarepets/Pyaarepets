import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { AuthShell } from "@/components/AuthShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Loading } from "@/components/ui";
import { SignupDetailsForm } from "@/features/auth/components/SignupDetailsForm";
import { ChatAlerts } from "@/features/chat/components/ChatAlerts";
import { useInboxCounts } from "@/features/inbox/api";
import { useAccount } from "@/features/profile/api";
import { isBusinessView } from "@/lib/account";
import { sessionUser } from "@/lib/frappe";
import { hardNavigate } from "@/lib/navigation";

/**
 * Layout route for signed-in pages: guests (and expired sessions) go to /sign-in, new Google users finish
 * sign-up first, business-only accounts go to /business. The session cookie says who is signed in, so the
 * account loads in the first request.
 */
export function SignedIn() {
  const { pathname, search } = useLocation();
  const signedIn = sessionUser() !== null;
  const { data: account, error } = useAccount(signedIn);
  const inbox = useInboxCounts(account && !account.needs_setup ? isBusinessView(account, pathname) : undefined);

  const toSignIn = <Navigate to={`/sign-in?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (!signedIn) return toSignIn;
  if (error) return error.httpStatus === 403 || error.httpStatus === 401 ? toSignIn : <ErrorAlert error={error} />;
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
  const shared = SHARED_PAGES.has(pathname) || pathname.startsWith("/chats") || pathname.startsWith("/help/");
  if (!account.is_pet_parent && !pathname.startsWith("/business") && !shared) {
    return <Navigate to="/business" replace />;
  }
  return (
    <AppShell account={account} badges={{ "/chats": inbox.total }}>
      <ChatAlerts />
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

/** Pages every account type uses (and every page under /chats and /help). */
const SHARED_PAGES = new Set(["/account", "/notifications", "/help"]);
