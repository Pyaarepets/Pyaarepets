import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { QuickLink } from "@/components/QuickLink";
import { Sheet } from "@/components/Sheet";
import { Button, Card, Loading, Pill } from "@/components/ui";
import { useDeleteSummary, usePet, usePetActions, type Pet } from "@/features/pets/api";
import { PetForm } from "@/features/pets/components/PetForm";
import { PetPhoto } from "@/features/pets/components/PetPhoto";
import { petSummary } from "@/features/pets/summary";
import { cx } from "@/lib/cx";
import { formatAge, formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

export default function PetProfilePage() {
  const { pet: id } = useParams();
  const navigate = useNavigate();
  const { data: pet, error } = usePet(id);
  const { update, loading, error: actionError } = usePetActions();
  const [editing, setEditing] = useState(false);
  const [photoMenu, setPhotoMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  usePageTitle(pet?.pet_name ?? "Pet");

  if (error) return <ErrorAlert error={error} />;
  if (!pet) return <Loading />;

  const missing = pet.missing_details?.split(", ").filter(Boolean) ?? [];
  const fix = (item: string) =>
    item === "a photo"
      ? () => setPhotoMenu(true)
      : item.endsWith("record")
        ? () => navigate(`/pets/${pet.name}/records/new`)
        : () => setEditing(true);

  return (
    <>
      <TopBar
        title={pet.pet_name}
        subtitle={petSummary(pet)}
        back="/pets"
        action={
          <PetMenu
            archived={pet.status === "Archived"}
            busy={loading}
            onEdit={() => setEditing(true)}
            onArchive={() =>
              update(pet.name, { status: pet.status === "Active" ? "Archived" : "Active" }).catch(() => undefined)
            }
            onDelete={() => setConfirmDelete(true)}
          />
        }
      />
      <PageBody>
        <ErrorAlert error={actionError} />
        <Card className="flex items-start gap-5">
          <PetPhoto pet={pet} open={photoMenu} onOpenChange={setPhotoMenu} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">Profile {pet.completeness}% complete</p>
              {pet.status === "Archived" && <Pill>Archived</Pill>}
            </div>
            <div
              role="progressbar"
              aria-label="Profile complete"
              aria-valuenow={pet.completeness}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 overflow-hidden rounded-full bg-sunken"
            >
              <div className="h-full rounded-full bg-brand" style={{ width: `${pet.completeness}%` }} />
            </div>
            {missing.length > 0 && (
              <p className="text-sm text-ink-muted">
                Add:{" "}
                {missing.map((item, i) => (
                  <span key={item}>
                    {i > 0 && " · "}
                    <button type="button" onClick={fix(item)} className="font-semibold text-brand-text hover:underline">
                      {item.replace(/^(a|the) /, "")}
                    </button>
                  </span>
                ))}
              </p>
            )}
          </div>
        </Card>

        <nav aria-label="Pet sections" className="grid gap-3 sm:grid-cols-3">
          <QuickLink to={`/pets/${pet.name}/timeline`} icon="pulse" label="Health timeline" />
          <QuickLink to="/reminders" icon="bell" label="Reminders" />
          <QuickLink to={`/pets/${pet.name}/passport`} icon="qr" label="Digital passport" />
        </nav>

        <Card>
          {editing ? (
            <PetForm pet={pet} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Details</h2>
                <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
                <Detail term="Species" value={pet.species} />
                <Detail term="Breed" value={pet.breed ?? "Not added"} />
                <Detail term="Sex" value={pet.sex} />
                <Detail term="Age" value={formatAge(pet.date_of_birth) || "Not added"} />
                <Detail
                  term="Weight"
                  value={pet.latest_weight_kg ? `${pet.latest_weight_kg} kg · ${formatDate(pet.latest_weight_on)}` : "Not added"}
                />
                <Detail term="Microchip" value={pet.microchip_id ? "Added · private" : "Not added"} />
              </dl>
            </>
          )}
        </Card>

        <DeletePet pet={pet} open={confirmDelete} onClose={() => setConfirmDelete(false)} />
      </PageBody>
    </>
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

const MENU_ITEM = "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] hover:bg-sunken disabled:opacity-60";

/** The ⋯ menu: Edit, Archive (or Restore) and Delete. */
function PetMenu({
  archived,
  busy,
  onEdit,
  onArchive,
  onDelete,
}: {
  archived: boolean;
  busy: boolean;
  onEdit: () => void;
  onArchive: () => void;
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
        <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-48 overflow-hidden rounded-lg border border-line bg-card py-1 shadow-lift">
          <button type="button" role="menuitem" className={MENU_ITEM} onClick={pick(onEdit)}>
            <Icon name="edit" className="h-4 w-4 text-ink-muted" /> Edit details
          </button>
          <button type="button" role="menuitem" className={MENU_ITEM} disabled={busy} onClick={pick(onArchive)}>
            <Icon name="archive" className="h-4 w-4 text-ink-muted" /> {archived ? "Restore" : "Archive"}
          </button>
          <button type="button" role="menuitem" className={cx(MENU_ITEM, "text-danger")} onClick={pick(onDelete)}>
            <Icon name="trash" className="h-4 w-4" /> Delete pet
          </button>
        </div>
      )}
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Confirm deleting a pet, listing everything that goes with it. */
function DeletePet({ pet, open, onClose }: { pet: Pet; open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { remove, loading, error } = usePetActions();
  const { data: summary, error: summaryError } = useDeleteSummary(pet.name, open);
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
          <p className="text-sm text-ink-muted">This can't be undone. These will be deleted too:</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px]">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-ink-muted">This can't be undone. Nothing else is linked to {pet.pet_name}.</p>
      )}
      {!!summary?.enquiries && (
        <p className="mt-3 text-sm text-ink-muted">
          {plural(summary.enquiries, "enquiry", "enquiries")} with providers: open ones are cancelled, and providers keep
          them without {pet.pet_name}&apos;s details.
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
          onClick={() => remove(pet.name).then(() => navigate("/pets", { replace: true }), () => undefined)}
        >
          Delete {pet.pet_name}
        </Button>
      </div>
    </Sheet>
  );
}
