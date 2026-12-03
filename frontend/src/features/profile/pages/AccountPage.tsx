import { useState } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon, type IconName } from "@/components/Icon";
import { Alert, Button, Card, Loading, Switch } from "@/components/ui";
import { useAccount, useMyProfile, useSignOutEverywhere, useUpdateProfile } from "@/features/profile/api";
import { useFrappeAuthApi } from "@/lib/frappe";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

type Preference = "notify_reminders" | "notify_enquiries";

const PREFERENCES: [Preference, string, string][] = [
  ["notify_reminders", "Reminder emails", "7 days and 1 day before something is due"],
  ["notify_enquiries", "Enquiry updates", "When a provider replies or proposes a time"],
];

export default function AccountPage() {
  usePageTitle("Account");
  const { data: account } = useAccount();
  const signOutAll = useSignOutEverywhere();
  const auth = useFrappeAuthApi();
  const [signedOutOthers, setSignedOutOthers] = useState(false);

  async function logout() {
    try {
      await auth.logout();
    } finally {
      hardNavigate("/sign-in");
    }
  }

  if (!account) return <Loading />;
  return (
    <>
      <TopBar title="Account" subtitle={`${account.full_name} · ${account.user}`} />
      <PageBody>
        {account.is_pet_parent && <Preferences />}

        <nav aria-label="Account links" className="overflow-hidden rounded-lg border border-line bg-card">
          {account.is_pet_parent && (
            <Row to="/my-profile" icon="user" title="Profile and sign-in" sub="Name, mobile, address, password" />
          )}
          <Row to="/notifications" icon="bell" title="Notifications" sub="Reminders and enquiry updates" />
          <Row to="/help" icon="info" title="Help & support" sub="FAQ, contact us, your cases" />
          <Row
            to="/business"
            icon="store"
            title={account.business ? "Your business" : "List your pet-care business"}
            sub={account.business ? "Listing, enquiries and verification" : "Free pilot listing for Surat providers"}
          />
          {account.is_pet_parent && account.is_provider && (
            <Row to="/home" icon="paw" title="Pet parent home" sub="Your pets and reminders" />
          )}
        </nav>

        <Card>
          <h2 className="text-lg font-semibold">Sessions</h2>
          {signedOutOthers && <Alert tone="success">You're signed out on all other devices.</Alert>}
          <ErrorAlert error={signOutAll.error} />
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              loading={signOutAll.loading}
              onClick={() => signOutAll.call({}).then(() => setSignedOutOthers(true), () => undefined)}
            >
              Sign out everywhere else
            </Button>
            <Button variant="secondary" onClick={logout}>
              Log out
            </Button>
          </div>
          <p className="mt-4 text-sm text-ink-muted">
            To delete your account and data,{" "}
            <Link to="/help" className="font-semibold text-brand-text">
              contact support
            </Link>
            .
          </p>
        </Card>
      </PageBody>
    </>
  );
}

function Preferences() {
  const { data: profile, mutate } = useMyProfile();
  const update = useUpdateProfile();

  async function toggle(field: Preference, value: boolean) {
    try {
      const updated = await update.call({ [field]: value });
      await mutate({ message: updated }, { revalidate: false });
    } catch {
      // shown below
    }
  }

  if (!profile) return null;
  return (
    <Card>
      <h2 className="text-lg font-semibold">Preferences</h2>
      <div className="divide-y divide-line">
        {PREFERENCES.map(([field, label, description]) => (
          <Switch
            key={field}
            label={label}
            description={description}
            checked={profile[field]}
            disabled={update.loading}
            onChange={(v) => toggle(field, v)}
          />
        ))}
      </div>
      <ErrorAlert error={update.error} />
    </Card>
  );
}

function Row({ to, icon, title, sub }: { to: string; icon: IconName; title: string; sub: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0 hover:bg-sunken">
      <Icon name={icon} className="h-5 w-5 text-brand-text" />
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-ink-muted">{sub}</span>
      </span>
      <Icon name="chevron" className="h-4 w-4 text-ink-muted" />
    </Link>
  );
}
