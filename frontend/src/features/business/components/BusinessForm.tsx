import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, ChipMultiGroup, SelectField, Switch, TextAreaField, TextField } from "@/components/ui";
import { EDITABLE, categoryNames, useBusinessActions, useEnableBusiness, type Business, type BusinessDetails } from "@/features/business/api";
import { useCategories } from "@/features/care/api";
import { useAccount } from "@/features/profile/api";
import { INDIAN_STATES } from "@/lib/states";
import { isValidPincode, normalizeIndianMobile, withoutKey } from "@/lib/validation";

/** Start an application (no `business`) or edit the business details. */
export function BusinessForm({ business, onSaved }: { business: Business | null; onSaved?: () => void }) {
  const { create, update, loading, error } = useBusinessActions();
  const enable = useEnableBusiness();
  const { data: account } = useAccount();
  const { data: categories } = useCategories();
  const [v, setV] = useState<BusinessDetails>({
    business_name: business?.business_name ?? "",
    categories: business?.categories ?? [],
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
  const locked = !!business && !EDITABLE.includes(business.status);
  const set = (field: keyof BusinessDetails) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [field]: e.target.value }));
    setErrors((x) => withoutKey(x, field));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const phone = normalizeIndianMobile(v.phone) ?? v.phone.trim();
    const found: Record<string, string> = {};
    if (v.business_name.trim().length < 2) found.business_name = "Add your business name";
    if (!v.categories.length) found.categories = "Choose at least one category";
    if (!v.area.trim()) found.area = "Add your area, e.g. Adajan";
    if (phone.replace(/\D/g, "").length < 10) found.phone = "Add a phone number parents can call";
    if (v.pincode && !isValidPincode(v.pincode)) found.pincode = "Enter a valid 6-digit pincode";
    setErrors(found);
    if (Object.keys(found).length) return;
    const doc = { ...v, phone };
    try {
      if (business) {
        await update(business.name, locked ? { ...doc, categories: business.categories } : doc);
      } else {
        if (!account?.is_provider) await enable.call({});
        await create(doc);
      }
      onSaved?.();
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <TextField label="Business name" value={v.business_name} maxLength={100} onChange={set("business_name")} error={errors.business_name} />
      <ChipMultiGroup
        label="Categories"
        options={(categories ?? []).map((c) => c.name)}
        value={categoryNames(v)}
        onChange={(names) => {
          setV((x) => ({ ...x, categories: names.map((service_category) => ({ service_category })) }));
          setErrors((x) => withoutKey(x, "categories"));
        }}
        disabled={locked}
        error={errors.categories}
        hint={locked ? "Categories can't change after you apply." : "Choose every kind of care you offer."}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Phone" type="tel" value={v.phone} onChange={set("phone")} error={errors.phone} />
        <TextField label="Email (optional)" type="email" value={v.email ?? ""} onChange={set("email")} />
        <TextField label="Area" value={v.area} maxLength={60} onChange={set("area")} error={errors.area} placeholder="e.g. Adajan" />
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
      <ErrorAlert error={error || enable.error} />
      <Button type="submit" loading={loading || enable.loading}>
        {business ? "Save" : "Start application"}
      </Button>
    </form>
  );
}
