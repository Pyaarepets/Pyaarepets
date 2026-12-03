import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, SelectField, TextField } from "@/components/ui";
import { INDIAN_STATES } from "@/lib/states";
import { LANGUAGES, useUpdateProfile, type LanguageCode, type Profile, type ProfileChanges } from "@/features/profile/api";
import { cleanFullName, isValidFullName, isValidPincode, normalizeIndianMobile, withoutKey } from "@/lib/validation";

export function DetailsCard({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [form, setForm] = useState({
    full_name: profile.full_name,
    mobile_no: profile.mobile_no.replace(/^\+91/, ""),
    preferred_language: (profile.preferred_language ?? "en") as LanguageCode,
    address: profile.address ?? "",
    city: profile.city ?? "",
    state: profile.state ?? "Gujarat",
    pincode: profile.pincode ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const { call: updateMyProfile } = useUpdateProfile();

  const set = (k: keyof typeof form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((errs) => withoutKey(errs, k));
    setSaved(null);
    setApiError(null);
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const mobile = normalizeIndianMobile(form.mobile_no);
    if (!isValidFullName(form.full_name)) errs.full_name = "Enter your full name (2–80 characters).";
    if (!mobile) errs.mobile_no = "Enter a valid 10-digit Indian mobile number.";
    if (form.pincode && !isValidPincode(form.pincode)) errs.pincode = "Enter a valid 6-digit pincode.";
    setErrors(errs);
    if (Object.keys(errs).length || !mobile) return;

    const changes: ProfileChanges = {};
    const fullName = cleanFullName(form.full_name);
    if (fullName !== profile.full_name) changes.full_name = fullName;
    if (mobile !== profile.mobile_no) changes.mobile_no = mobile;
    if (form.preferred_language !== (profile.preferred_language ?? "en")) changes.preferred_language = form.preferred_language;
    if (form.address.trim() !== (profile.address ?? "")) changes.address = form.address.trim();
    if (form.city.trim() !== (profile.city ?? "")) changes.city = form.city.trim();
    if (form.state !== (profile.state ?? "Gujarat")) changes.state = form.state;
    if (form.pincode.trim() !== (profile.pincode ?? "")) changes.pincode = form.pincode.trim();

    if (!Object.keys(changes).length) {
      setSaved("Nothing to update.");
      return;
    }

    setBusy(true);
    try {
      onSaved(await updateMyProfile(changes));
      setSaved("Profile saved.");
    } catch (err) {
      setApiError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">Personal details</h2>
      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-5 sm:grid-cols-2">
        <TextField
          className="sm:col-span-2"
          label="Full name"
          name="full_name"
          autoComplete="name"
          value={form.full_name}
          onChange={(e) => set("full_name")(e.target.value)}
          error={errors.full_name}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          value={profile.email}
          readOnly
          disabled
          hint="Your verified login email. It can't be changed here."
        />
        <TextField
          label="Mobile number"
          name="mobile_no"
          prefix="+91"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={14}
          value={form.mobile_no}
          onChange={(e) => set("mobile_no")(e.target.value)}
          error={errors.mobile_no}
        />
        <div>
          <label htmlFor="preferred_language" className="mb-1.5 block text-sm font-medium text-ink">
            Preferred language
          </label>
          <select
            id="preferred_language"
            name="preferred_language"
            value={form.preferred_language}
            onChange={(e) => set("preferred_language")(e.target.value)}
            className="h-12 w-full rounded-xl border border-line bg-card px-3 text-[15px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <TextField
          label="City"
          name="city"
          autoComplete="address-level2"
          value={form.city}
          onChange={(e) => set("city")(e.target.value)}
        />
        <SelectField label="State" name="state" value={form.state} onChange={(e) => set("state")(e.target.value)} options={INDIAN_STATES} />
        <div className="sm:col-span-2">
          <label htmlFor="address" className="mb-1.5 block text-sm font-medium text-ink">
            Address
          </label>
          <textarea
            id="address"
            name="address"
            rows={2}
            maxLength={500}
            autoComplete="street-address"
            value={form.address}
            onChange={(e) => set("address")(e.target.value)}
            className="w-full rounded-xl border border-line bg-card px-3.5 py-3 text-[15px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <TextField
          label="Pincode"
          name="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={form.pincode}
          onChange={(e) => set("pincode")(e.target.value.replace(/\D/g, ""))}
          error={errors.pincode}
        />
        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" loading={busy} className="sm:w-auto">
            Save changes
          </Button>
          {saved && <Alert tone="success">{saved}</Alert>}
          <ErrorAlert error={apiError} />
        </div>
      </form>
    </Card>
  );
}
