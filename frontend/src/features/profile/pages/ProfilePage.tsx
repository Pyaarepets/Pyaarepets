import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { DetailsCard } from "@/features/profile/components/DetailsCard";
import { ProfileHeader } from "@/features/profile/components/ProfileHeader";
import { SignInMethods } from "@/features/profile/components/SignInMethods";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, Spinner } from "@/components/ui";
import { useMyProfile, type Profile } from "@/features/profile/api";
import { useFrappeAuthApi } from "@/lib/frappe";
import { toFrappeError } from "@/lib/errors";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

export default function ProfilePage() {
  usePageTitle("My profile");
  const navigate = useNavigate();
  const auth = useFrappeAuthApi();
  const { data, error, mutate } = useMyProfile();
  const profile = data?.message ?? null;
  const loadFailure = error ? toFrappeError(error) : null;
  const notLoggedIn = loadFailure && (loadFailure.status === 401 || loadFailure.status === 403);
  const loadError = loadFailure && !notLoggedIn ? error : null;

  useEffect(() => {
    if (notLoggedIn) navigate("/sign-in?next=/my-profile", { replace: true });
  }, [notLoggedIn, navigate]);

  const setProfile = (p: Profile) => void mutate({ message: p }, { revalidate: false });
  const load = () => void mutate();

  async function onLogout() {
    try {
      await auth.logout();
    } finally {
      hardNavigate("/sign-in");
    }
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo />
          <Button variant="secondary" className="h-10 px-4 text-sm" onClick={onLogout}>
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <ErrorAlert error={loadError} />
        {!profile && !loadError && (
          <div className="flex items-center gap-3 py-20 text-ink-500" role="status">
            <Spinner /> Loading your profile…
          </div>
        )}
        {profile && (
          <>
            <ProfileHeader profile={profile} />
            <DetailsCard profile={profile} onSaved={setProfile} />
            <SignInMethods profile={profile} onChanged={load} />
          </>
        )}
      </main>
    </div>
  );
}
