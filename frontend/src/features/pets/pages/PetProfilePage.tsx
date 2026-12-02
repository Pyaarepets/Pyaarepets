import { useState, type ChangeEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useFrappeFileUpload } from "frappe-react-sdk";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon, type IconName } from "@/components/Icon";
import { Button, Card, Loading, Pill } from "@/components/ui";
import { useDeletePet, usePet, useSetPetStatus } from "@/features/pets/api";
import { PetAvatar } from "@/features/pets/components/PetAvatar";
import { petSummary } from "@/features/pets/summary";
import { PetForm } from "@/features/pets/components/PetForm";
import { formatAge, formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** PP-04 Pet profile: completeness, details, quick links, photo, edit, archive and delete. */
export default function PetProfilePage() {
  const { pet: id } = useParams();
  const navigate = useNavigate();
  const { data: pet, error, mutate } = usePet(id);
  const setStatus = useSetPetStatus();
  const remove = useDeletePet();
  const upload = useFrappeFileUpload();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  usePageTitle(pet?.pet_name ?? "Pet");

  if (error) return <ErrorAlert error={error} />;
  if (!pet) return <Loading />;

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !pet) return;
    // Pet photos are public files so a passport link can show them; nothing else about the pet is.
    await upload.upload(file, { doctype: "Pet", docname: pet.name, fieldname: "photo", isPrivate: false });
    void mutate(); // uploads go through upload_file, not usePostMethod
  }

  return (
    <>
      <TopBar title={pet.pet_name} subtitle={petSummary(pet)} back="/pets" />
      <PageBody>
        <Card className="flex flex-wrap items-center gap-5">
          <label className="relative cursor-pointer" title="Change photo">
            <PetAvatar name={pet.pet_name} photo={pet.photo} size="lg" />
            <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border border-line bg-card">
              <Icon name="upload" className="h-4 w-4" />
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onPhoto} aria-label="Pet photo" />
          </label>
          <div className="min-w-0 flex-1">
            <p className="text-3xl font-bold text-brand-text">{pet.completeness}%</p>
            <p className="text-sm font-semibold">records complete</p>
            <p className="text-sm text-ink-muted">
              Record completeness, not a health score.
              {pet.missing.length > 0 && ` Add ${pet.missing.slice(0, 2).join(" and ")} to complete it.`}
            </p>
          </div>
          {pet.status === "Archived" && <Pill>Archived</Pill>}
        </Card>
        <ErrorAlert error={upload.error} />

        <nav aria-label="Pet sections" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Quick to={`/pets/${pet.name}/timeline`} icon="pulse" label="Health timeline" />
          <Quick to="/reminders" icon="bell" label="Reminders" />
          <Quick to={`/pets/${pet.name}/passport`} icon="qr" label="Digital passport" />
          <Quick to={`/pets/${pet.name}/documents`} icon="file" label="Documents" />
        </nav>

        <Card>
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
                <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
                <Detail term="Species" value={pet.species} />
                <Detail term="Sex" value={pet.sex} />
                <Detail term="Age" value={formatAge(pet.date_of_birth) || "Not added"} />
                <Detail
                  term="Weight"
                  value={pet.weight_kg ? `${pet.weight_kg} kg · ${formatDate(pet.weight_on, { year: undefined })}` : "Not added"}
                />
                <Detail term="Microchip" value={pet.microchip_id ? "Added · private" : "Not added"} />
              </dl>
            </>
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Manage</h2>
          <ErrorAlert error={setStatus.error || remove.error} />
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              loading={setStatus.loading}
              onClick={async () => {
                try {
                  await setStatus.call({ name: pet.name, status: pet.status === "Active" ? "Archived" : "Active" });
                } catch {
                  // shown above
                }
              }}
            >
              {pet.status === "Active" ? "Archive" : "Restore"}
            </Button>
            {confirmDelete ? (
              <Button
                variant="danger"
                loading={remove.loading}
                onClick={async () => {
                  try {
                    await remove.call({ name: pet.name });
                    navigate("/pets", { replace: true });
                  } catch {
                    setConfirmDelete(false);
                  }
                }}
              >
                Yes, delete {pet.pet_name} and all records
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" className="h-4 w-4" /> Delete pet…
              </Button>
            )}
          </div>
        </Card>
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

function Quick({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-lg border border-line bg-card p-3.5 text-sm font-semibold hover:border-brand">
      <Icon name={icon} className="h-5 w-5 text-brand-text" />
      {label}
    </Link>
  );
}
