import { SelectField, TextAreaField, TextField } from "@/components/ui";
import { INDIAN_STATES } from "@/lib/states";

export type AddressKey = "state" | "city" | "area" | "pincode" | "address";

/** State, city, area, pincode and address, the same everywhere a business enters where it is. */
export function AddressFields({ values, errors = {}, onChange }: { values: Partial<Record<AddressKey, string | null>>; errors?: Record<string, string | undefined>; onChange: (key: AddressKey, value: string) => void }) {
  const field = (key: AddressKey) => ({
    value: values[key] ?? "",
    error: errors[key],
    onChange: (e: { target: { value: string } }) => onChange(key, e.target.value),
  });
  return (
    <>
      <SelectField label="State" options={INDIAN_STATES} {...field("state")} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="City" {...field("city")} />
        <TextField label="Area" {...field("area")} />
        <TextField label="Pincode" inputMode="numeric" maxLength={6} {...field("pincode")} />
      </div>
      <TextAreaField label="Address (optional)" rows={2} {...field("address")} />
    </>
  );
}
