import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, SelectField, Switch, TextAreaField, TextField } from "@/components/ui";
import { useSaveBusiness, type Business, type BusinessDetails } from "@/features/business/api";
import { useCategories } from "@/features/care/api";
import { INDIAN_STATES } from "@/lib/states";
import { isValidPincode, normalizeIndianMobile } from "@/lib/validation";

/** PR-01/PR-02 business details. The category can only change before the application is submitted. */
export function BusinessForm({ business, onSaved }: { business: Business | null; onSaved: (b: Business) => void }) {
  const save = useSaveBusiness();
  const { data: categories } = useCategories();
  const [v, setV] = useState<BusinessDetails>({
    business_name: business?.business_name ?? "",
    category: business?.category ?? "",
    phone: business?.phone ?? "",
    email: business?.email ?? "",
    area: business?.area ?? "",
    areas_served: business?.areas_served ?? "",
    address: business?.address ?? "",
    state: business?.state ?? "Gujarat",
    pincode: business?.pincode ?? "",
    description: business?.description ?? "",
    accepting_enquiries: business?.accepting_enquiries ?? 1,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const locked = !!business && !["Draft", "More Info Needed"].includes(business.status);
  const set = (field: keyof BusinessDetails) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [field]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if ((v.business_name ?? "").trim().length < 2) found.business_name = "Add your business name";
    if (!v.category) found.category = "Choose a category";
    if (!v.area?.trim()) found.area = "Add your area, e.g. Adajan";
    const phone = normalizeIndianMobile(v.phone ?? "") ?? (v.phone ?? "").trim();
    if (phone.replace(/\D/g, "").length < 10) found.phone = "Add a phone number parents can call";
    if (v.pincode && !isValidPincode(v.pincode)) found.pincode = "Enter a valid 6-digit pincode";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      onSaved(await save.call({ ...v, phone, ...(locked ? { category: undefined } : {}) }));
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <TextField label="Business name" value={v.business_name ?? ""} maxLength={100} onChange={set("business_name")} error={errors.business_name} />
      <SelectField
        label="Category"
        value={v.category ?? ""}
        onChange={set("category")}
        disabled={locked}
        placeholder="Choose a category"
        options={(categories ?? []).map((c) => c.name)}
        error={errors.category}
        hint={locked ? "The category can't change after you apply." : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Phone" type="tel" value={v.phone ?? ""} onChange={set("phone")} error={errors.phone} />
        <TextField label="Email (optional)" type="email" value={v.email ?? ""} onChange={set("email")} />
        <TextField label="Area" value={v.area ?? ""} maxLength={60} onChange={set("area")} error={errors.area} placeholder="e.g. Adajan" />
        <TextField label="Pincode (optional)" inputMode="numeric" maxLength={6} value={v.pincode ?? ""} onChange={set("pincode")} error={errors.pincode} />
      </div>
      <TextField label="Areas served (optional)" value={v.areas_served ?? ""} maxLength={140} onChange={set("areas_served")} placeholder="e.g. Adajan, Pal, Rander" />
      <TextAreaField label="Address (optional)" rows={2} value={v.address ?? ""} onChange={set("address")} />
      <SelectField label="State" value={v.state ?? "Gujarat"} onChange={set("state")} options={INDIAN_STATES} />
      <TextAreaField label="Description" value={v.description ?? ""} onChange={set("description")} hint="What parents see on your listing." />
      {business && (
        <Switch
          label="Accept new enquiries"
          description="Turn off during holidays. Existing chats continue."
          checked={!!v.accepting_enquiries}
          onChange={(on) => setV((x) => ({ ...x, accepting_enquiries: on ? 1 : 0 }))}
        />
      )}
      <ErrorAlert error={save.error} />
      <Button type="submit" loading={save.loading}>
        {business ? "Save" : "Start application"}
      </Button>
    </form>
  );
}
