import { useNavigate, useSearchParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, EmptyState, Loading } from "@/components/ui";
import { useOpenReminders, usePets, type Reminder } from "@/features/pets/api";
import { PetCard } from "@/features/pets/components/PetCard";
import { PetForm } from "@/features/pets/components/PetForm";
import { usePageTitle } from "@/lib/usePageTitle";

/** Your pets: the list, with the add-a-pet form in a sheet (?add=1). */
export default function PetsPage() {
  usePageTitle("Your pets");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const adding = params.get("add") === "1";
  const { data: pets, error } = usePets();
  const { data: reminders } = useOpenReminders();
  const openForm = (open: boolean) => setParams(open ? { add: "1" } : {});
  // Reminders come soonest first, so the first one per pet is its next.
  const next = new Map<string, Reminder>();
  for (const r of reminders ?? []) if (!next.has(r.pet)) next.set(r.pet, r);

  return (
    <>
      <TopBar
        band
        eyebrow="Your family"
        title="Your pets"
        subtitle={pets ? `${pets.length} pet${pets.length === 1 ? "" : "s"} · records stay private to you` : undefined}
        action={
          <Button className="h-10 px-4 text-sm" onClick={() => openForm(true)}>
            <Icon name="plus" className="h-4 w-4" /> Add pet
          </Button>
        }
      />
      <PageBody>
        <ErrorAlert error={error} />
        {!pets && !error && <Loading />}
        {pets && !pets.length && (
          <EmptyState title="Add your first pet" action={<Button onClick={() => openForm(true)}>Add pet</Button>}>
            Dogs, cats, birds, rabbits and more. Keep vaccines, vet visits and weights in one place.
          </EmptyState>
        )}
        {pets && pets.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {pets.map((p) => (
              <PetCard key={p.name} pet={p} next={next.get(p.name)} />
            ))}
          </div>
        )}
      </PageBody>
      <Sheet open={adding} onClose={() => openForm(false)} title="Add a pet">
        <PetForm onSaved={(pet) => navigate(`/pets/${pet.name}`)} onCancel={() => openForm(false)} />
      </Sheet>
    </>
  );
}
