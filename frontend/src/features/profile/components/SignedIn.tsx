import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { AppShell } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Loading } from "@/components/ui";
import { useMyProfile } from "@/features/profile/api";

/**
 * Layout route for signed-in pages. Guests go to /sign-in (and come back afterwards); a Pet Parent
 * who hasn't recorded their privacy choices goes to /onboarding first (PP-01). The server enforces
 * both as well; this only routes people to the right screen.
 */
export function SignedIn({ bare = false }: { bare?: boolean }) {
  const { pathname, search } = useLocation();
  const { currentUser, isLoading } = useFrappeAuth();
  const profile = useMyProfile();

  if (isLoading) return <Loading />;
  if (!currentUser) return <Navigate to={`/sign-in?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (profile.error) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <ErrorAlert error={profile.error} />
      </main>
    );
  }
  const data = profile.data?.message;
  if (!data) return <Loading />;
  if (!data.onboarding_complete && !bare) return <Navigate to="/onboarding" replace />;
  if (bare) return <Outlet />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
