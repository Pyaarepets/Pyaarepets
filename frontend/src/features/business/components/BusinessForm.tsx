import { AddressFields, type AddressKey } from "@/components/AddressFields";
import { ContactLinks } from "@/features/business/components/ContactLinks";
import { lazy, Suspense, useState, type FormEvent, type ReactNode } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, ChipMultiGroup, Switch, TextAreaField, TextField } from "@/components/ui";
import { EDITABLE, categoryNames, useBusinessActions, useMapsKey, useSubcategories, type Business, type BusinessDetails } from "@/features/business/api";
import { CategoryDetails, DETAILS } from "@/features/business/components/CategoryDetails";
import { useCategories } from "@/features/care/api";
import { INDIAN_STATES } from "@/lib/states";
import { isValidPincode, normalizeIndianMobile, withoutKey } from "@/lib/validation";

const MapPicker = lazy(() => import("@/features/business/components/MapPicker"));

const PROFILE_FIELDS = ["alt_contact_name", "alt_contact_phone", "employee_count", "landmark", "service_radius_km", "owner_name", "established_year", "whatsapp", "website", "instagram", "facebook", "city", "latitude", "longitude", "home_visit", "doorstep_delivery", "store_pickup"];

/** Start an application (no `business`) or edit the business details. */
export function BusinessForm({ business, onSaved }: { business: Business | null; onSaved?: () => void }) {
  const { create, update, loading, error } = useBusinessActions();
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
  const [more, setMore] = useState<Record<string, string | number | null | undefined>>(() => {
    const names = [...PROFILE_FIELDS, ...Object.values(DETAILS).flat().map(([name]) => name)];
    const saved = (business ?? {}) as unknown as Record<string, string | number | null>;
    return Object.fromEntries(names.filter((n) => saved[n] != null).map((n) => [n, saved[n]]));
  });
  const [subs, setSubs] = useState((business?.subcategories ?? []).map((s) => s.service_subcategory));
  const [answers, setAnswers] = useState(business?.answers ?? []);
  const [sameAsPhone, setSameAsPhone] = useState(!!business?.whatsapp && business.whatsapp === business.phone);
  const subOptions = (useSubcategories(categoryNames(v)).data ?? []).map((s) => s.name);
  const mapsKey = useMapsKey().data;
  const setExtra = (name: string, value: string | number | null | undefined) => {
    setMore((x) => ({ ...x, [name]: value }));
    setErrors((x) => withoutKey(x, name));
  };
  const text = (name: string) => ({ value: more[name] || "", error: errors[name], onChange: (e: { target: { value: string } }) => setExtra(name, e.target.value) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const locked = !!business && !EDITABLE.includes(business.status);
  const setAddress = (key: AddressKey, value: string) => {
    if (key === "city") setExtra(key, value);
    else {
      setV((x) => ({ ...x, [key]: value }));
      setErrors((x) => withoutKey(x, key));
    }
  };
  const set = (field: keyof BusinessDetails) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [field]: e.target.value }));
    setErrors((x) => withoutKey(x, field));
  };

  const missing = [
    !business?.owner_name && "owner's name",
    !business?.city && "city",
    !business?.state && "state",
    !business?.pincode && "pincode",
    !business?.description && "description",
    !business?.email && "business email",
  ].filter(Boolean);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const phone = normalizeIndianMobile(v.phone) ?? v.phone.trim();
    const found: Record<string, string> = {};
    if (v.business_name.trim().length < 2) found.business_name = "Add your business name";
    if (!v.categories.length) found.categories = "Choose at least one category";
    if (!v.area.trim()) found.area = "Add your area, e.g. Adajan";
    if (!phone) found.phone = "Add a phone number parents can call";
    else if (phone.replace(/\D/g, "").length < 10) found.phone = "Enter a valid phone number with at least 10 digits";
    if (v.pincode && !isValidPincode(v.pincode)) found.pincode = "Enter a valid 6-digit pincode";
    for (const link of ["website", "instagram", "facebook"]) {
      if (more[link] && !String(more[link]).startsWith("https://")) found[link] = "Start the link with https://";
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const doc = {
      ...v,
      ...more,
      phone,
      ...(sameAsPhone && { whatsapp: phone }),
      answers,
      subcategories: subs.filter((s) => subOptions.includes(s)).map((service_subcategory) => ({ service_subcategory })),
    } as BusinessDetails;
    try {
      if (business) {
        await update(business.name, locked ? { ...doc, categories: business.categories } : doc);
      } else {
        await create(doc);
      }
      onSaved?.();
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      {business && missing.length > 0 && (
        <p role="status" className="rounded-lg border border-line p-3 text-sm">
          Still needed before you can apply: <strong>{missing.join(", ")}</strong>.
        </p>
      )}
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
      {subOptions.length > 0 && <ChipMultiGroup label="Subcategories" options={subOptions} value={subs} onChange={setSubs} hint="Pick what fits your business." />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Owner's full name" maxLength={100} {...text("owner_name")} />
        <TextField label="Year established (optional)" type="number" {...text("established_year")} />
      </div>
      <TextAreaField label="Description" value={v.description ?? ""} onChange={set("description")} hint="What parents see on your listing." />
      <FormSection startOpen={!business} title="Contact" invalid={["phone", "whatsapp", "website", "instagram", "facebook"].some((k) => !!errors[k])}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Phone" type="tel" value={v.phone} onChange={set("phone")} error={errors.phone} />
        <TextField label="Email (optional)" type="email" value={v.email ?? ""} onChange={set("email")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Alternative contact person (optional)" maxLength={100} {...text("alt_contact_name")} />
        <TextField label="Alternative contact number (optional)" type="tel" {...text("alt_contact_phone")} />
        <TextField label="Number of employees (optional)" type="number" min={0} {...text("employee_count")} />
      </div>
      <ContactLinks sameAsPhone={sameAsPhone} onSameAsPhone={setSameAsPhone} field={text} />
      </FormSection>
      <FormSection startOpen={!business} title="Location and visits" invalid={["area", "pincode", "city"].some((k) => !!errors[k])}>
      {mapsKey && (
        <Suspense fallback={<p className="text-sm">Loading map…</p>}>
          <MapPicker
            apiKey={mapsKey}
            latitude={Number(more.latitude) || null}
            longitude={Number(more.longitude) || null}
            onPick={(p) => {
              setMore((x) => ({ ...x, latitude: p.latitude, longitude: p.longitude, city: p.city ?? "" }));
              setV((x) => ({ ...x, address: p.address ?? x.address, area: p.area ?? "", pincode: p.pincode ?? "", state: INDIAN_STATES.find((s) => s === p.state) ?? x.state }));
            }}
          />
        </Suspense>
      )}
      <AddressFields values={{ state: v.state, city: more.city as string, area: v.area, pincode: v.pincode, address: v.address }} errors={errors} onChange={setAddress} />
      <TextField label="Areas served (optional)" value={v.areas_served ?? ""} maxLength={140} onChange={set("areas_served")} placeholder="e.g. Adajan, Pal, Rander" />
      <div className="grid gap-3 sm:grid-cols-3">
        {([["home_visit", "Home visits"], ["doorstep_delivery", "Doorstep delivery"], ["store_pickup", "In-store pickup"]] as const).map(([name, label]) => (
          <label key={name} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-brand" checked={!!more[name]} onChange={(e) => setExtra(name, e.target.checked ? 1 : 0)} /> {label}
          </label>
        ))}
      </div>
      </FormSection>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Nearby landmark (optional)" maxLength={140} {...text("landmark")} />
        <TextField label="Home service radius in km (optional)" type="number" min={0} {...text("service_radius_km")} />
      </div>
      <CategoryDetails categories={categoryNames(v)} values={more} onChange={setExtra} answers={answers} onAnswers={setAnswers} />
      {business && (
        <Switch
          label="Accept new enquiries"
          description="Turn off during holidays. Existing chats continue."
          checked={!!v.accepting_enquiries}
          onChange={(on) => setV((x) => ({ ...x, accepting_enquiries: on ? 1 : 0 }))}
        />
      )}
      <ErrorAlert error={error} />
      <Button type="submit" loading={loading}>
        {business ? "Save" : "Start application"}
      </Button>
    </form>
  );
}

/** A part of the long form that can be folded away. It opens by itself when something in it needs fixing. */
function FormSection({ title, startOpen, invalid, children }: { startOpen: boolean; title: string; invalid: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <details className="rounded-lg border border-line" open={open || invalid} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer p-3 font-semibold">{title}</summary>
      <div className="space-y-4 px-3 pb-3">{children}</div>
    </details>
  );
}
