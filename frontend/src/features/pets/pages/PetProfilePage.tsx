import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PageBody, PageError, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, ButtonLink, Card, Loading } from "@/components/ui";
import {
  useDeleteSummary,
  useOpenReminders,
  usePet,
  usePetActions,
  usePetPhotos,
  useRecords,
  type Pet,
} from "@/features/pets/api";
import { PetForm } from "@/features/pets/components/PetForm";
import { PetGallery } from "@/features/pets/components/PetGallery";
import { RecordIcon } from "@/features/pets/components/RecordIcon";
import { ReminderRow } from "@/features/pets/components/ReminderRow";
import { recordTitle } from "@/features/pets/records";
import { petSummary } from "@/features/pets/summary";
import { cx } from "@/lib/cx";
import { formatAge, formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

export default function PetProfilePage() {
  const { pet: id } = useParams();
  const navigate = useNavigate();
  const { data: pet, error } = usePet(id);
  const { data: photos } = usePetPhotos(id ?? "");
  const { data: records } = useRecords(id ?? "");
  const { data: reminders } = useOpenReminders(id, 3);
  const [editing, setEditing] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  usePageTitle(pet?.pet_name ?? "Pet");

  if (error) return <PageError title="Pet" back="/pets" error={error} />;
  if (!pet) return <Loading />;

  const missing = pet.missing_details?.split(", ").filter(Boolean) ?? [];
  const fix = (item: string) =>
    item === "a photo"
      ? () =>
          document
            .getElementById("photo-section")
            ?.scrollIntoView({ behavior: "smooth" })
      : item.endsWith("record")
        ? () => navigate(`/pets/${pet.name}/records/new`)
        : () => setEditing(true);
  const edit = () => {
    setEditing(true);
    document.getElementById("details")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <TopBar
        title={pet.pet_name}
        subtitle={petSummary(pet)}
        back="/pets"
        action={
          <PetMenu onEdit={edit} onDelete={() => setConfirmDelete(true)} />
        }
      />

      <PageBody>
        <Card className="flex flex-col gap-5 sm:flex-row">
          {pet.photo && (
            <ProfilePhoto
              pet={pet}
              count={photos?.length ?? 0}
              onOpen={() => setGallery(true)}
            />
          )}
          <div className="min-w-0 flex-1 space-y-4">
            <dl className="grid grid-cols-3 divide-x divide-line rounded-xl bg-sunken py-3 text-center">
              <Stat
                term="Weight"
                value={
                  pet.latest_weight_kg ? `${pet.latest_weight_kg} kg` : "—"
                }
              />
              <Stat
                term="Records"
                value={records ? String(records.length) : "—"}
              />
              <Stat term="Profile" value={`${pet.completeness}%`} />
            </dl>
            {missing.length > 0 && (
              <p className="text-sm text-ink-muted">
                Complete the profile:{" "}
                {missing.map((item, i) => (
                  <span key={item}>
                    {i > 0 && " · "}
                    <button
                      type="button"
                      onClick={fix(item)}
                      className="font-semibold text-brand-text hover:underline"
                    >
                      {item.replace(/^(a|the) /, "")}
                    </button>
                  </span>
                ))}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <ButtonLink to={`/pets/${pet.name}/records/new`}>
                <Icon name="plus" className="h-4 w-4" /> Add health record
              </ButtonLink>
              <ButtonLink variant="secondary" to={`/pets/${pet.name}/share`}>
                <Icon name="link" className="h-4 w-4" /> Share passport
              </ButtonLink>
            </div>
            <Link
              to={`/pets/${pet.name}/passport`}
              className="flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-text"
            >
              <Icon name="qr" className="h-4 w-4" /> View digital passport
            </Link>
          </div>
        </Card>

        <PetGallery pet={pet} open={gallery} onOpenChange={setGallery} />

        <Section
          title="Upcoming care"
          more={{ to: "/reminders", label: "See all" }}
        >
          {!reminders?.length ? (
            <p className="rounded-lg border border-dashed border-line bg-card p-4 text-sm text-ink-muted">
              Nothing due. Add a record with a next due date and we&apos;ll
              remind you.
            </p>
          ) : (
            <ul className="space-y-3">
              {reminders.map((r) => (
                <ReminderRow key={r.name} reminder={r} />
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="Health timeline"
          more={
            records?.length
              ? {
                  to: `/pets/${pet.name}/timeline`,
                  label: `See all ${records.length}`,
                }
              : undefined
          }
        >
          {!records?.length ? (
            <p className="rounded-lg border border-dashed border-line bg-card p-4 text-sm text-ink-muted">
              No records yet. Add a vaccine, vet visit or weight to start{" "}
              {pet.pet_name}&apos;s timeline.
            </p>
          ) : (
            <ol className="space-y-3 rounded-lg border border-line bg-card p-4">
              {records.slice(0, 3).map((r) => (
                <li key={r.name} className="flex items-center gap-3">
                  <RecordIcon type={r.record_type} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {recordTitle(r)}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {r.record_type} · {formatDate(r.record_date)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>

        <Card>
          <div id="details" className="scroll-mt-6">
            {editing ? (
              <PetForm
                pet={pet}
                onSaved={() => setEditing(false)}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Details</h2>
                  <Button
                    variant="ghost"
                    className="h-9 px-3 text-sm"
                    onClick={() => setEditing(true)}
                  >
                    Edit
                  </Button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
                  <Detail term="Species" value={pet.species} />
                  <Detail term="Breed" value={pet.breed ?? "Not added"} />
                  <Detail term="Sex" value={pet.sex} />
                  <Detail
                    term="Age"
                    value={formatAge(pet.date_of_birth) || "Not added"}
                  />
                  <Detail
                    term="Weight"
                    value={
                      pet.latest_weight_kg
                        ? `${pet.latest_weight_kg} kg · ${formatDate(pet.latest_weight_on)}`
                        : "Not added"
                    }
                  />
                  <Detail
                    term="Microchip"
                    value={pet.microchip_id ? "Added · private" : "Not added"}
                  />
                </dl>
              </>
            )}
          </div>
        </Card>

        <DeletePet
          pet={pet}
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
        />
      </PageBody>
    </>
  );
}

/** The profile photo; opens the photos. */
function ProfilePhoto({
  pet,
  count,
  onOpen,
}: {
  pet: Pet;
  count: number;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${pet.pet_name}'s photos`}
      className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-sunken sm:aspect-auto sm:h-48 sm:w-48"
    >
      <img
        src={pet.photo ?? ""}
        alt={`${pet.pet_name}'s profile photo`}
        className="h-full w-full object-cover"
      />
      {count > 1 && (
        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-semibold text-white">
          <Icon name="image" className="h-3.5 w-3.5" /> {plural(count, "photo")}
        </span>
      )}
    </button>
  );
}

function Section({
  title,
  more,
  children,
}: {
  title: string;
  more?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        {more && (
          <Link to={more.to} className="text-sm font-semibold text-brand-text">
            {more.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Stat({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{term}</dt>
      <dd className="text-lg font-bold">{value}</dd>
    </div>
  );
}

function Detail({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{term}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

const MENU_ITEM =
  "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] hover:bg-sunken disabled:opacity-60";

/** The ⋯ menu: Edit and Delete. */
function PetMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const pick = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid h-10 w-10 place-items-center rounded-full text-ink-muted hover:bg-sunken"
      >
        <Icon name="more" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-48 overflow-hidden rounded-lg border border-line bg-card py-1 shadow-lift"
        >
          <button
            type="button"
            role="menuitem"
            className={MENU_ITEM}
            onClick={pick(onEdit)}
          >
            <Icon name="edit" className="h-4 w-4 text-ink-muted" /> Edit details
          </button>
          <button
            type="button"
            role="menuitem"
            className={cx(MENU_ITEM, "text-danger")}
            onClick={pick(onDelete)}
          >
            <Icon name="trash" className="h-4 w-4" /> Delete pet
          </button>
        </div>
      )}
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** Confirm deleting a pet, listing everything that goes with it. */
function DeletePet({
  pet,
  open,
  onClose,
}: {
  pet: Pet;
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { remove, loading, error } = usePetActions();
  const { data: summary, error: summaryError } = useDeleteSummary(
    pet.name,
    open,
  );
  const items = summary
    ? (
        [
          [summary.records, "health record"],
          [summary.reminders, "reminder"],
          [summary.passport_links, "passport link"],
          [summary.files, "file"],
        ] as const
      )
        .filter(([n]) => n > 0)
        .map(([n, label]) => plural(n, label))
    : [];

  return (
    <Sheet open={open} onClose={onClose} title={`Delete ${pet.pet_name}?`}>
      {!summary ? (
        !summaryError && <Loading />
      ) : items.length ? (
        <>
          <p className="text-sm text-ink-muted">
            This can't be undone. These will be deleted too:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px]">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-ink-muted">
          This can't be undone. Nothing else is linked to {pet.pet_name}.
        </p>
      )}
      {!!summary?.enquiries && (
        <p className="mt-3 text-sm text-ink-muted">
          {plural(summary.enquiries, "enquiry", "enquiries")} with providers:
          open ones are cancelled, and providers keep them without{" "}
          {pet.pet_name}&apos;s details.
        </p>
      )}
      <ErrorAlert error={summaryError || error} />
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row">
        <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          className="sm:flex-1"
          loading={loading}
          disabled={!summary}
          onClick={() =>
            remove(pet.name).then(
              () => navigate("/pets", { replace: true }),
              () => undefined,
            )
          }
        >
          Delete {pet.pet_name}
        </Button>
      </div>
    </Sheet>
  );
}
