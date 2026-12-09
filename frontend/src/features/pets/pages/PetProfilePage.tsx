import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { QuickLink } from "@/components/QuickLink";
import { Button, Card, Loading, Pill } from "@/components/ui";
import { usePet, usePetActions } from "@/features/pets/api";
import { PetForm } from "@/features/pets/components/PetForm";
import { PetPhoto } from "@/features/pets/components/PetPhoto";
import { petSummary } from "@/features/pets/summary";
import { formatAge, formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

export default function PetProfilePage() {
  const { pet: id } = useParams();
  const navigate = useNavigate();
  const { data: pet, error } = usePet(id);
  const { update, remove, loading, error: actionError } = usePetActions();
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
      <TopBar title={pet.pet_name} subtitle={petSummary(pet)} back="/pets" />
      <PageBody>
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

        <Card>
          <h2 className="text-lg font-semibold">Manage</h2>
          <ErrorAlert error={actionError} />
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              loading={loading}
              onClick={() => update(pet.name, { status: pet.status === "Active" ? "Archived" : "Active" }).catch(() => undefined)}
            >
              {pet.status === "Active" ? "Archive" : "Restore"}
            </Button>
            {confirmDelete ? (
              <Button
                variant="danger"
                loading={loading}
                onClick={() =>
                  remove(pet.name).then(
                    () => navigate("/pets", { replace: true }),
                    () => setConfirmDelete(false),
                  )
                }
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
