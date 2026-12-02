import { useState } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon, type IconName } from "@/components/Icon";
import { Alert, Button, Card, Loading, Switch } from "@/components/ui";
import { useMyProfile, useSignOutEverywhere, useUpdateProfile, type Profile } from "@/features/profile/api";
import { useFrappeAuthApi } from "@/lib/frappe";
import { formatDate } from "@/lib/format";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

type Preference = "notify_reminders" | "notify_enquiries" | "marketing_consent";

const PREFERENCES: [Preference, string, string][] = [
  ["notify_reminders", "Reminder emails", "7 days and 1 day before something is due"],
  ["notify_enquiries", "Enquiry updates", "When a provider replies or proposes a time"],
  ["marketing_consent", "Product news", "Occasional emails about PyaarePets"],
];

/** PP-16: preferences, privacy, links to profile / help / business, session controls. */
export default function AccountPage() {
  usePageTitle("Account");
  const profile = useMyProfile();
  const update = useUpdateProfile();
  const signOutAll = useSignOutEverywhere();
  const auth = useFrappeAuthApi();
  const [signedOutOthers, setSignedOutOthers] = useState(false);
  const me = profile.data?.message;

  async function toggle(field: Preference, value: boolean) {
    try {
      const updated = await update.call({ [field]: value });
      await profile.mutate({ message: updated as Profile }, { revalidate: false });
    } catch {
      // shown below
    }
  }

  async function logout() {
    try {
      await auth.logout();
    } finally {
      hardNavigate("/sign-in");
    }
  }

  if (!me) return <Loading />;
  return (
    <>
      <TopBar title="Account" subtitle={`${me.full_name} · ${me.email}`} />
      <PageBody>
        <Card>
          <h2 className="text-lg font-semibold">Preferences</h2>
          <div className="divide-y divide-line">
            {PREFERENCES.map(([field, label, description]) => (
              <Switch
                key={field}
                label={label}
                description={description}
                checked={me[field]}
                disabled={update.loading}
                onChange={(v) => toggle(field, v)}
              />
            ))}
          </div>
          <ErrorAlert error={update.error} />
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Privacy</h2>
          <p className="mt-2 text-sm text-ink-muted">
            Terms and privacy notice agreed {formatDate(me.privacy_accepted_on)} · product news{" "}
            {me.marketing_consent ? `on since ${formatDate(me.marketing_consent_on)}` : "off"}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            Emails and notifications never include health details, only a prompt to open PyaarePets.
          </p>
        </Card>

        <nav aria-label="Account links" className="overflow-hidden rounded-lg border border-line bg-card">
          <Row to="/my-profile" icon="user" title="Profile and sign-in" sub="Name, mobile, address, password" />
          <Row to="/notifications" icon="bell" title="Notifications" sub="Reminders and enquiry updates" />
          <Row to="/help" icon="info" title="Help & support" sub="FAQ, contact us, your cases" />
          <Row
            to="/business"
            icon="store"
            title={me.business ? "Your business" : "List your pet-care business"}
            sub={me.business ? "Listing, enquiries and verification" : "Free pilot listing for Surat providers"}
          />
        </nav>

        <Card>
          <h2 className="text-lg font-semibold">Sessions</h2>
          {signedOutOthers && <Alert tone="success">You're signed out on all other devices.</Alert>}
          <ErrorAlert error={signOutAll.error} />
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              loading={signOutAll.loading}
              onClick={async () => {
                try {
                  await signOutAll.call({});
                  setSignedOutOthers(true);
                } catch {
                  // shown above
                }
              }}
            >
              Sign out everywhere else
            </Button>
            <Button variant="secondary" onClick={logout}>
              Log out
            </Button>
          </div>
          <p className="mt-4 text-sm text-ink-muted">
            To delete your account and data, <Link to="/help" className="font-semibold text-brand-text">contact support</Link>.
          </p>
        </Card>
      </PageBody>
    </>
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
