import { Card } from "@/components/ui";
import type { Profile } from "@/features/profile/api";
import { formatMobileForDisplay } from "@/lib/validation";

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function VerifiedTag({ verified, soon }: { verified: boolean; soon?: boolean }) {
  return verified ? (
    <span className="text-success">· Verified</span>
  ) : (
    <span className="text-ink-muted">· Not verified{soon ? " (coming soon)" : ""}</span>
  );
}

export function ProfileHeader({ profile }: { profile: Profile }) {
  return (
    <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand text-2xl font-bold text-brand-on">
        {initials(profile.full_name)}
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-tight">{profile.full_name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-brand-tint px-3 py-1 font-semibold text-brand-text">Pet Parent</span>
          <span className="rounded-full bg-sunken px-3 py-1 text-ink">ID {profile.name}</span>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-ink">
          <li className="break-all">
            {profile.email} <VerifiedTag verified={profile.email_verified} />
          </li>
          <li>
            {formatMobileForDisplay(profile.mobile_no)} <VerifiedTag verified={profile.mobile_verified} soon />
          </li>
        </ul>
      </div>
    </Card>
  );
}
