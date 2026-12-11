import { useMemo, useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, FileButton, SelectField, TextField } from "@/components/ui";
import {
  PHOTO_TYPES,
  SEXES,
  SPECIES,
  photoUpload,
  useBreeds,
  usePetActions,
  useRecordActions,
  type Pet,
} from "@/features/pets/api";
import { PetAvatar } from "@/features/pets/components/PetAvatar";
import { useUpload } from "@/lib/frappe";
import { todayISO } from "@/lib/format";
import { withoutKey } from "@/lib/validation";

const MICROCHIP = /^[0-9A-Za-z]{9,15}$/;

type Values = Pick<Pet, "pet_name" | "species" | "breed" | "sex" | "date_of_birth" | "microchip_id">;

/** Whole years between `dob` and today, as a string for the input. */
function ageFrom(dob: string | null) {
  if (!dob) return "";
  const [y, m, d] = dob.split("-").map(Number);
  const now = new Date();
  const total = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m - (now.getDate() < d ? 1 : 0);
  return String(Math.floor(total / 12));
}

/** Approximate date of birth (YYYY-MM-DD) for an age in years. */
function dobFromAge(years: number) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toLocaleDateString("en-CA");
}

/** Add a pet (no `pet`, with an optional photo) or edit one. The server repeats every check. */
export function PetForm({ pet, onSaved, onCancel }: { pet?: Pet; onSaved: (pet: Pet) => void; onCancel: () => void }) {
  const { create, update, loading, error } = usePetActions();
  const records = useRecordActions();
  const initialAge = useMemo(() => ageFrom(pet?.date_of_birth ?? null), [pet?.date_of_birth]);
  const [age, setAge] = useState(initialAge);
  const [weight, setWeight] = useState("");
  const [values, setValues] = useState<Values>({
    pet_name: pet?.pet_name ?? "",
    species: pet?.species ?? "Dog",
    breed: pet?.breed ?? null,
    sex: pet?.sex ?? "Unknown",
    date_of_birth: pet?.date_of_birth ?? null,
    microchip_id: pet?.microchip_id ?? null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const upload = useUpload();
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  const { data: breeds } = useBreeds(values.species);
  const changeAge = (e: { target: { value: string } }) => {
    setAge(e.target.value);
    setErrors((x) => withoutKey(x, "age"));
  };
  const set = (field: keyof Values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value || null, ...(field === "species" ? { breed: null } : {}) }));
    setErrors((x) => withoutKey(x, field));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = values.pet_name.trim();
    const chip = (values.microchip_id ?? "").replace(/\s/g, "");
    const found: Record<string, string> = {};
    const years = Number(age || 0);
    const kg = Number(weight);
    if (!name || name.length > 40) found.pet_name = "Add your pet's name (1–40 characters)";
    if (!Number.isInteger(years) || years < 0 || years > 40) found.age = "Enter an age from 0 to 40 years";
    if (weight && !(kg > 0 && kg <= 200)) found.weight = "Enter a weight between 0.01 and 200 kg";
    if (chip && !MICROCHIP.test(chip)) found.microchip_id = "A microchip ID has 9 to 15 letters or digits";
    setErrors(found);
    if (Object.keys(found).length) return;
    const date_of_birth = age === initialAge ? values.date_of_birth : age ? dobFromAge(years) : null;
    const doc = { ...values, date_of_birth, pet_name: name, microchip_id: chip || null };
    try {
      if (pet) return onSaved(await update(pet.name, doc));
      const created = await create(doc);
      if (weight) {
        await records.create({ pet: created.name, record_type: "Weight", title: "Weight", record_date: todayISO(), weight_kg: kg });
      }
      if (photo) await upload.upload(photo, photoUpload(created.name));
      onSaved(created);
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      {!pet && (
        <div className="flex items-center gap-4">
          <PetAvatar name={values.pet_name || "?"} photo={preview} size="lg" />
          <div>
            <p className="mb-2 text-sm font-medium">Photo (optional)</p>
            <FileButton label={photo ? "Change photo" : "Upload photo"} accept={PHOTO_TYPES} onFile={setPhoto} />
          </div>
        </div>
      )}
      <TextField
        label="Pet name"
        required
        value={values.pet_name}
        onChange={set("pet_name")}
        error={errors.pet_name}
        maxLength={40}
      />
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
        {!pet && (
          <TextField
            label="Weight in kg (optional)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.1"
            value={weight}
            onChange={(e) => {
              setWeight(e.target.value);
              setErrors((x) => withoutKey(x, "weight"));
            }}
            error={errors.weight}
          />
        )}
      </div>
      <TextField
        label="Age in years (optional)"
        type="number"
        inputMode="numeric"
        min={0}
        max={40}
        placeholder="e.g. 3"
        value={age}
        onChange={changeAge}
        error={errors.age}
        hint="A guess is fine. We use it for age-based reminders."
      />
      <TextField
        label="Microchip ID (optional)"
        value={values.microchip_id ?? ""}
        onChange={set("microchip_id")}
        error={errors.microchip_id}
        hint="Private to you unless you share it on a passport link."
      />
      <ErrorAlert error={error || records.error || upload.error} />
      <div className="flex gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1" loading={loading || records.loading || upload.loading}>
          {pet ? "Save changes" : "Add pet"}
        </Button>
      </div>
    </form>
  );
}
