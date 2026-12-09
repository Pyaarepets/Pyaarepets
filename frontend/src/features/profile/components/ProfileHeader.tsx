import { Card } from "@/components/ui";
import type { Profile } from "@/features/profile/api";

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function VerifiedTag({ verified }: { verified: boolean }) {
  return verified ? <span className="text-success">· Verified</span> : <span className="text-ink-muted">· Not verified</span>;
}

export function ProfileHeader({ profile }: { profile: Profile }) {
  return (
    <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand text-2xl font-bold text-brand-on">
        {initials(profile.full_name)}
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-tight">{profile.full_name}</h1>
        <span className="mt-2 inline-block rounded-full bg-brand-tint px-3 py-1 text-sm font-semibold text-brand-text">
          Pet Parent
        </span>
        <p className="mt-3 break-all text-sm text-ink">
          {profile.email} <VerifiedTag verified={profile.email_verified} />
        </p>
      </div>
    </Card>
  );
}
