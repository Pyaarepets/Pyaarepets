import { useNavigate, useSearchParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, Loading } from "@/components/ui";
import { usePets } from "@/features/pets/api";
import { PetCard } from "@/features/pets/components/PetCard";
import { PetForm } from "@/features/pets/components/PetForm";
import { usePageTitle } from "@/lib/usePageTitle";

/** PP-03 Your pets: list and the add-a-pet form (?add=1). */
export default function PetsPage() {
  usePageTitle("Your pets");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const adding = params.get("add") === "1";
  const { data: pets, error } = usePets();
  const openForm = (open: boolean) => setParams(open ? { add: "1" } : {});

  return (
    <>
      <TopBar
        title="Your pets"
        subtitle={pets ? `${pets.length} pet${pets.length === 1 ? "" : "s"} · private to you` : undefined}
        action={
          !adding && (
            <Button className="h-10 px-4 text-sm" onClick={() => openForm(true)}>
              <Icon name="plus" className="h-4 w-4" /> Add a pet
            </Button>
          )
        }
      />
      <PageBody>
        <ErrorAlert error={error} />
        {adding && (
          <Card>
            <h2 className="mb-4 text-lg font-semibold">Add a pet</h2>
            <PetForm onSaved={(pet) => navigate(`/pets/${pet.name}`)} onCancel={() => openForm(false)} />
          </Card>
        )}
        {!pets && !error && <Loading />}
        {pets && !pets.length && !adding && (
          <EmptyState title="Add your first pet" action={<Button onClick={() => openForm(true)}>Add a pet</Button>}>
            Dogs, cats, birds, rabbits and more.
          </EmptyState>
        )}
        {pets && pets.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {pets.map((p) => (
              <PetCard key={p.name} pet={p} />
            ))}
          </div>
        )}
      </PageBody>
    </>
  );
}
