import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Loading } from "@/components/ui";
import { useMyProfile, type Profile } from "@/features/profile/api";
import { DetailsCard } from "@/features/profile/components/DetailsCard";
import { ProfileHeader } from "@/features/profile/components/ProfileHeader";
import { SignInMethods } from "@/features/profile/components/SignInMethods";
import { usePageTitle } from "@/lib/usePageTitle";

export default function ProfilePage() {
  usePageTitle("My profile");
  const { data: profile, error, mutate } = useMyProfile();
  const setProfile = (p: Profile) => void mutate({ message: p }, { revalidate: false });

  return (
    <>
      <TopBar title="My profile" back="/account" />
      <PageBody>
        <ErrorAlert error={error} />
        {!profile && !error && <Loading label="Loading your profile…" />}
        {profile && (
          <>
            <ProfileHeader profile={profile} />
            <DetailsCard profile={profile} onSaved={setProfile} />
            <SignInMethods profile={profile} onChanged={() => void mutate()} />
          </>
        )}
      </PageBody>
    </>
  );
}
