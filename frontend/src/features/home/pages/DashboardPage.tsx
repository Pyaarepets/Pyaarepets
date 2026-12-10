import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { QuickLink } from "@/components/QuickLink";
import { EmptyState, Loading, StatusPill } from "@/components/ui";
import { useHome } from "@/features/home/api";
import { PetCard } from "@/features/pets/components/PetCard";
import { ReminderRow } from "@/features/pets/components/ReminderRow";
import { formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const greeting = (hour = new Date().getHours()) =>
  hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

const todayLabel = (day = new Date()) =>
  day.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

/** Home: what's due, quick actions, pets, care and the latest enquiry update. */
export default function DashboardPage() {
  usePageTitle("Home");
  const { data: home, error } = useHome();
  if (error) return <ErrorAlert error={error} />;
  if (!home) return <Loading />;
  const petName = (id: string) =>
    home.pets.find((p) => p.name === id)?.pet_name;
  const firstPet = home.pets[0]?.name;

  return (
    <>
      <TopBar
        band
        title={`${greeting()}, ${home.first_name}`}
        subtitle={todayLabel()}
        action={
          <Link
            to="/notifications"
            className="relative grid h-11 w-11 place-items-center rounded-full bg-card shadow-card"
            aria-label={`Notifications${home.unread_notifications ? `, ${home.unread_notifications} unread` : ""}`}
          >
            <Icon name="bell" />
            {home.unread_notifications > 0 && (
              <span
                className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-accent"
                aria-hidden="true"
              />
            )}
          </Link>
        }
      />
      <PageBody className="-mt-8">
        {home.enquiry_update && (
          <Link
            to="/enquiries"
            className="block rounded-lg border border-accent/40 bg-accent-tint p-4 text-accent-text"
          >
            <span className="flex items-center justify-between gap-3">
              <strong>{home.enquiry_update.provider_name}</strong>
              <StatusPill status="Appointment Proposed" />
            </span>
            <span className="mt-1 block text-sm">
              {home.enquiry_update.service ?? "Appointment"} for{" "}
              {home.enquiry_update.pet_name} ·{" "}
              {formatDateTime(home.enquiry_update.appointment_on)} · waiting for
              you to confirm
            </span>
          </Link>
        )}

        {home.due_reminders.length > 0 && (
          <section aria-labelledby="due">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="due" className="text-lg font-semibold">
                Due soon
              </h2>
              <Link
                to="/reminders"
                className="text-sm font-semibold text-brand-text"
              >
                See all
              </Link>
            </div>
            <ul className="space-y-3">
              {home.due_reminders.map((r) => (
                <ReminderRow
                  key={r.name}
                  reminder={r}
                  petName={petName(r.pet)}
                />
              ))}
            </ul>
          </section>
        )}

        <nav aria-label="Quick actions" className="grid gap-3 sm:grid-cols-3">
          <QuickLink
            to={firstPet ? `/pets/${firstPet}/records/new` : "/pets"}
            icon="plus"
            label="Add record"
          />
          <QuickLink
            to={firstPet ? `/pets/${firstPet}/share` : "/pets"}
            icon="qr"
            label="Share passport"
          />
          <QuickLink to="/care" icon="search" label="Find care" />
        </nav>

        <section aria-labelledby="your-pets">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="your-pets" className="text-lg font-semibold">
              Your pets
            </h2>
            <Link to="/pets" className="text-sm font-semibold text-brand-text">
              See all
            </Link>
          </div>
          {home.pets.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {home.pets.map((p) => (
                <PetCard key={p.name} pet={p} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Add your first pet"
              action={
                <Link
                  to="/pets?add=1"
                  className="font-semibold text-brand-text"
                >
                  Add a pet
                </Link>
              }
            >
              Dogs, cats, birds, rabbits and more. Records stay private to you.
            </EmptyState>
          )}
        </section>

        <Link
          to="/care"
          className="block rounded-lg bg-brand-deep p-5 text-white"
        >
          <span className="text-sm font-semibold uppercase tracking-wider text-white/80">
            Find care you can check
          </span>
          <span className="mt-1 block text-xl font-bold">
            Verified vets and groomers in Surat
          </span>
          <span className="mt-1 block text-sm text-white/80">
            Every badge shows what our team reviewed and when.
          </span>
        </Link>
      </PageBody>
    </>
  );
}
