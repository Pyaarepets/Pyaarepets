import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { PageBody } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon, type IconName } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Alert, Button, Card, Loading, Switch, TextField } from "@/components/ui";
import { useAccount, useMyProfile, useRequestDeletion, useUpdateProfile, type Account } from "@/features/profile/api";
import { formatDate } from "@/lib/format";
import { dropBrowserSubscription } from "@/features/chat/push";
import { useFrappeAuthApi } from "@/lib/frappe";
import { hardNavigate } from "@/lib/navigation";
import { usePageTitle } from "@/lib/usePageTitle";

type Preference = "notify_reminders" | "notify_enquiries";

const PREFERENCES: [Preference, string, string][] = [
  ["notify_reminders", "Reminder emails", "7 days before, 1 day before and on the due date"],
  ["notify_enquiries", "Enquiry updates", "When a business replies, proposes a time or declines"],
];

export default function AccountPage() {
  usePageTitle("Account");
  const { data: account } = useAccount();
  const { data: profile } = useMyProfile(!!account?.is_pet_parent);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!account) return <Loading />;
  return (
    <>
      <PageBody>
        <header className="flex flex-col items-center pt-4 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-brand text-2xl font-bold text-brand-on">
            {initials(account.full_name)}
          </span>
          <h1 className="mt-3 text-xl font-bold">{account.full_name}</h1>
          <p className="text-sm text-ink-muted">{account.user}</p>
          {account.is_pet_parent && (
            <Link
              to="/my-profile"
              className="mt-3 rounded-full border border-line bg-card px-4 py-1.5 text-sm font-semibold hover:bg-sunken"
            >
              Edit profile
            </Link>
          )}
        </header>

        {profile && (
          <dl className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-card text-center shadow-card">
            <Stat term="Pets" value={profile.pets} />
            <Stat term="Records" value={profile.records} />
            <Stat term="Joined" value={formatDate(profile.joined, { day: undefined })} />
          </dl>
        )}

        {account.is_pet_parent && <Preferences />}

        <nav aria-label="Account links" className="overflow-hidden rounded-lg border border-line bg-card shadow-card">
          {account.is_pet_parent && <Row to="/my-profile" icon="user" title="Personal details" />}
          {account.business && <Row to="/business/listing" icon="store" title="Business details" description="Profile, rate card and opening hours" />}
          <Row to="/notifications" icon="bell" title="Notifications" />
          <Row to="/help" icon="info" title="Help & support" />
          <Row to="/terms" icon="file" title="Terms & privacy" />
          {/* Accounts that are both switch sides here; everyone else has the tabs. */}
          {account.is_pet_parent && account.is_provider && (
            <>
              <Row to="/business" icon="store" title="Your business" />
              <Row to="/home" icon="paw" title="Pet parent home" />
            </>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-line bg-card font-semibold shadow-card hover:bg-sunken"
        >
          <Icon name="logout" className="h-5 w-5 text-ink-muted" /> Log out
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="mx-auto block text-sm font-semibold text-danger hover:underline"
        >
          Delete my account
        </button>
      </PageBody>
      <LogoutSheet account={account} open={confirmLogout} onClose={() => setConfirmLogout(false)} />
      {confirmDelete && <DeleteAccountSheet account={account} onClose={() => setConfirmDelete(false)} />}
    </>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

function Stat({ term, value }: { term: string; value: string | number }) {
  return (
    <div className="flex flex-col-reverse px-2 py-3">
      <dt className="text-xs text-ink-muted">{term}</dt>
      <dd className="text-lg font-bold">{value}</dd>
    </div>
  );
}

/** "Log out?" panel naming the account being left. */
function LogoutSheet({ account, open, onClose }: { account: Account; open: boolean; onClose: () => void }) {
  const auth = useFrappeAuthApi();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await dropBrowserSubscription().catch(() => undefined); // no chat alerts for this account on this device
      await auth.logout();
    } finally {
      hardNavigate("/sign-in");
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Log out?">
      <p className="text-sm text-ink-muted">You're logged in as {account.user}. You can log back in any time.</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row-reverse">
        <Button className="bg-ink hover:bg-ink/90 sm:flex-1" loading={busy} onClick={logout}>
          Log out
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

/** "Delete your account?": deactivates the account now; staff delete the data after the emailed confirmation. */
function DeleteAccountSheet({ account, onClose }: { account: Account; onClose: () => void }) {
  const request = useRequestDeletion();
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  const what = account.is_pet_parent
    ? "your profile, pets, health records and chats"
    : "your account and chats, and your listing is taken down";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const confirmed = typed.trim().toUpperCase() === "DELETE";
    setProblem(confirmed ? "" : "Type DELETE to confirm.");
    if (!confirmed) return;
    try {
      await request.call({ confirm: typed });
      await dropBrowserSubscription().catch(() => undefined);
      setDone(true);
    } catch {
      // shown below
    }
  }

  if (done) {
    return (
      <Sheet open onClose={() => hardNavigate("/")} title="Account deactivated">
        <Alert tone="success">
          We've emailed {account.user} a link to confirm. After you confirm, our team deletes {what}.
        </Alert>
        <Button full className="mt-5" onClick={() => hardNavigate("/")}>
          OK
        </Button>
      </Sheet>
    );
  }
  return (
    <Sheet open onClose={onClose} title="Delete your account?">
      <form noValidate onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-muted">
          Your account is turned off straight away and you're logged out. We'll email you a link to confirm, then
          our team deletes {what}. This can't be undone.
        </p>
        <TextField
          label="Type DELETE to confirm"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          error={problem}
          autoComplete="off"
          autoCapitalize="characters"
        />
        <ErrorAlert error={request.error} />
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <Button type="submit" variant="danger" className="sm:flex-1" loading={request.loading}>
            Delete my account
          </Button>
          <Button type="button" variant="secondary" className="sm:flex-1" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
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
      <h2 className="text-lg font-semibold">Email me about</h2>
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

function Row({ to, icon, title, description }: { to: string; icon: IconName; title: string; description?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0 hover:bg-sunken">
      <Icon name={icon} className="h-5 w-5 text-ink-muted" />
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        {description && <span className="block text-sm text-ink-muted">{description}</span>}
      </span>
      <Icon name="chevron" className="h-4 w-4 text-ink-muted" />
    </Link>
  );
}
