import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, SelectField, TextField } from "@/components/ui";
import { SEXES, SPECIES, useBreeds, usePetActions, type Pet } from "@/features/pets/api";
import { todayISO } from "@/lib/format";
import { withoutKey } from "@/lib/validation";

const MICROCHIP = /^[0-9A-Za-z]{9,15}$/;

type Values = Pick<Pet, "pet_name" | "species" | "breed" | "sex" | "date_of_birth" | "microchip_id">;

/** Add a pet (no `pet`) or edit one. The server repeats every check. */
export function PetForm({ pet, onSaved, onCancel }: { pet?: Pet; onSaved: (pet: Pet) => void; onCancel: () => void }) {
  const { create, update, loading, error } = usePetActions();
  const [values, setValues] = useState<Values>({
    pet_name: pet?.pet_name ?? "",
    species: pet?.species ?? "Dog",
    breed: pet?.breed ?? null,
    sex: pet?.sex ?? "Unknown",
    date_of_birth: pet?.date_of_birth ?? null,
    microchip_id: pet?.microchip_id ?? null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { data: breeds } = useBreeds(values.species);
  const set = (field: keyof Values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value || null, ...(field === "species" ? { breed: null } : {}) }));
    setErrors((x) => withoutKey(x, field));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = values.pet_name.trim();
    const chip = (values.microchip_id ?? "").replace(/\s/g, "");
    const found: Record<string, string> = {};
    if (!name || name.length > 40) found.pet_name = "Add your pet's name (1–40 characters)";
    if (values.date_of_birth && values.date_of_birth > todayISO()) found.date_of_birth = "Date of birth can't be in the future";
    if (chip && !MICROCHIP.test(chip)) found.microchip_id = "A microchip ID has 9 to 15 letters or digits";
    setErrors(found);
    if (Object.keys(found).length) return;
    const doc = { ...values, pet_name: name, microchip_id: chip || null };
    try {
      onSaved(pet ? await update(pet.name, doc) : await create(doc));
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <TextField label="Name" value={values.pet_name} onChange={set("pet_name")} error={errors.pet_name} maxLength={40} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Species" value={values.species} onChange={set("species")} options={[...SPECIES]} />
        <SelectField
          label="Breed (optional)"
          value={values.breed ?? ""}
          onChange={set("breed")}
          placeholder="Not listed"
          options={(breeds ?? []).map((b) => b.name)}
        />
        <SelectField label="Sex" value={values.sex} onChange={set("sex")} options={[...SEXES]} />
        <TextField
          label="Date of birth (optional)"
          type="date"
          max={todayISO()}
          value={values.date_of_birth ?? ""}
          onChange={set("date_of_birth")}
          error={errors.date_of_birth}
        />
      </div>
      <TextField
        label="Microchip ID (optional)"
        value={values.microchip_id ?? ""}
        onChange={set("microchip_id")}
        error={errors.microchip_id}
        hint="Private to you unless you share it on a passport link."
      />
      <ErrorAlert error={error} />
      <div className="flex gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1" loading={loading}>
          {pet ? "Save changes" : "Add pet"}
        </Button>
      </div>
    </form>
  );
}
