import { Switch, TextField } from "@/components/ui";

type Value = string | number | null | undefined;
type Kind = "text" | "number" | "check";
type Field = [name: string, label: string, kind: Kind];

/** Extra questions per category. Field names match Service Provider. */
export const DETAILS: Record<string, Field[]> = {
  "Vet clinic": [["vet_name", "Veterinarian name", "text"], ["vet_qualification", "Qualification", "text"], ["vet_registration_number", "Registration number", "text"], ["vet_council", "Veterinary council", "text"], ["consultation_fee", "Consultation fee (₹)", "number"], ["online_consultation", "Online consultation", "check"], ["emergency_service", "Emergency service", "check"]],
  Grooming: [["experience_years", "Years of experience", "number"], ["specialisation", "Breed or size specialisation", "text"]],
  "Boarding & day-care": [["boarding_capacity", "Total capacity", "number"], ["has_ac", "AC rooms", "check"], ["has_cctv", "CCTV", "check"], ["provides_food", "Food provided", "check"]],
  Training: [["experience_years", "Years of experience", "number"], ["group_sessions", "Group sessions", "check"], ["online_sessions", "Online sessions", "check"]],
  "Walking & sitting": [["pets_per_walk", "Pets handled at once", "number"], ["gps_tracking", "GPS tracking", "check"], ["photo_updates", "Photo and video updates", "check"]],
};

/** The questions for the chosen categories, each asked once. */
export const detailFields = (categories: string[]) => [...new Map(categories.flatMap((c) => DETAILS[c] ?? []).map((f) => [f[0], f])).values()];

export function CategoryDetails({ categories, values, onChange }: { categories: string[]; values: Record<string, Value>; onChange: (name: string, value: Value) => void }) {
  const fields = detailFields(categories);
  if (!fields.length) return null;
  return (
    <fieldset className="space-y-4">
      <legend className="mb-2 font-semibold">About your services</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([name, label, kind]) =>
          kind === "check" ? (
            <Switch key={name} label={label} checked={!!values[name]} onChange={(on) => onChange(name, on ? 1 : 0)} />
          ) : (
            <TextField key={name} label={label} type={kind} min={kind === "number" ? 0 : undefined} value={values[name] || ""} onChange={(e) => onChange(name, kind === "number" ? Number(e.target.value) : e.target.value)} />
          ),
        )}
      </div>
    </fieldset>
  );
}
