import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, ButtonLink, EmptyState, Loading, StatusPill } from "@/components/ui";
import { useHome } from "@/features/home/api";
import { PetAvatar } from "@/features/pets/components/PetAvatar";
import { ReminderRow } from "@/features/pets/components/ReminderRow";
import { petSummary } from "@/features/pets/summary";
import { formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

type PetAction = "record" | "share";
const PET_ACTIONS: Record<PetAction, { title: string; hint: string; to: (pet: string) => string }> = {
  record: {
    title: "Which pet is this record for?",
    hint: "Choose a pet to add a vaccine, vet visit, weight or other health record.",
    to: (pet) => `/pets/${pet}/records/new`,
  },
  share: {
    title: "Whose passport do you want to share?",
    hint: "You choose what the link shows and how long it works.",
    to: (pet) => `/pets/${pet}/share`,
  },
};

const greeting = (hour = new Date().getHours()) =>
  hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

/** Home: what's due, quick actions, pets, care and the latest enquiry update. */
export default function DashboardPage() {
  usePageTitle("Home");
  const navigate = useNavigate();
  const { data: home, error } = useHome();
  const [picking, setPicking] = useState<PetAction | null>(null);
  if (error) return <ErrorAlert error={error} />;
  if (!home) return <Loading />;
  const petName = (id: string) =>
    home.pets.find((p) => p.name === id)?.pet_name;
  // With one pet, go straight there; with more, ask which pet.
  const pick = (action: PetAction) =>
    home.pets.length === 1 ? navigate(PET_ACTIONS[action].to(home.pets[0].name)) : setPicking(action);

  return (
    <>
      <TopBar
        band
        title={`${greeting()}, ${home.first_name}`}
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
      <PageBody>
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

        <section aria-labelledby="your-pets">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="your-pets" className="text-lg font-semibold">
              Your pets
            </h2>
            {home.pets.length > 0 && (
              <Link to="/pets" className="text-sm font-semibold text-brand-text">
                See all
              </Link>
            )}
          </div>
          {home.pets.length ? (
            <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {home.pets.map((p) => (
                <li key={p.name}>
                  <Link to={`/pets/${p.name}`} className="flex w-20 flex-col items-center gap-1.5 text-center">
                    <PetAvatar name={p.pet_name} photo={p.photo} size="lg" />
                    <span className="w-full truncate text-sm font-semibold">{p.pet_name}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/pets?add=1" className="flex w-20 flex-col items-center gap-1.5 text-center">
                  <span className="grid h-20 w-20 place-items-center rounded-full border-[1.5px] border-dashed border-line-strong text-brand-text">
                    <Icon name="plus" />
                  </span>
                  <span className="text-sm font-semibold text-brand-text">Add pet</span>
                </Link>
              </li>
            </ul>
          ) : (
            <EmptyState
              title="Add your first pet"
              action={
                <ButtonLink to="/pets?add=1">
                  <Icon name="plus" className="h-4 w-4" /> Add pet
                </ButtonLink>
              }
            >
              Dogs, cats, birds, rabbits and more. Records stay private to you.
            </EmptyState>
          )}
        </section>

        {home.pets.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <Button className="whitespace-nowrap px-3 text-sm" onClick={() => pick("record")}>
              <Icon name="plus" className="h-4 w-4" /> Add health record
            </Button>
            <Button variant="secondary" className="whitespace-nowrap px-3 text-sm" onClick={() => pick("share")}>
              <Icon name="link" className="h-4 w-4" /> Share passport
            </Button>
          </div>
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

        <Link
          to="/care"
          className="block rounded-2xl bg-brand-deep p-5 text-white shadow-card"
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
      {picking && (
        <Sheet open onClose={() => setPicking(null)} title={PET_ACTIONS[picking].title}>
          <p className="text-sm text-ink-muted">{PET_ACTIONS[picking].hint}</p>
          <ul className="mt-4 space-y-2">
            {home.pets.map((p) => (
              <li key={p.name}>
                <Link
                  to={PET_ACTIONS[picking].to(p.name)}
                  className="flex items-center gap-3 rounded-xl border border-line p-3 hover:border-brand"
                >
                  <PetAvatar name={p.pet_name} photo={p.photo} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.pet_name}</span>
                    <span className="block truncate text-sm text-ink-muted">{petSummary(p)}</span>
                  </span>
                  <Icon name="chevron" className="h-5 w-5 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
