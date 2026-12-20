import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { ContactFields } from "@/components/ContactFields";
import { cleanContact, contactErrors, contactFromProfile, type Contact } from "@/lib/contact";
import { Alert, Button, Card, SelectField, TextField } from "@/components/ui";
import { LANGUAGES, useUpdateProfile, type LanguageCode, type Profile, type ProfileChanges } from "@/features/profile/api";
import { cleanFullName, isValidFullName, withoutKey } from "@/lib/validation";

export function DetailsCard({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [form, setForm] = useState({
    full_name: profile.full_name,
    preferred_language: (profile.preferred_language ?? "en") as LanguageCode,
    ...contactFromProfile(profile),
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
    const errs: Record<string, string> = { ...contactErrors(form) };
    if (!isValidFullName(form.full_name)) errs.full_name = "Enter your full name (2–80 characters).";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const changes: ProfileChanges = {};
    const fullName = cleanFullName(form.full_name);
    if (fullName !== profile.full_name) changes.full_name = fullName;
    if (form.preferred_language !== (profile.preferred_language ?? "en")) changes.preferred_language = form.preferred_language;
    const contact = cleanContact(form);
    const before = { ...contactFromProfile(profile), mobile_no: profile.mobile_no ?? "" };
    for (const field of Object.keys(contact) as (keyof Contact)[]) {
      if (contact[field] !== before[field]) changes[field] = contact[field];
    }

    if (!Object.keys(changes).length) {
      setSaved("No changes to save.");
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
        <SelectField
          label="Preferred language"
          id="preferred_language"
          name="preferred_language"
          value={form.preferred_language}
          onChange={(e) => set("preferred_language")(e.target.value)}
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
        />
        <ContactFields value={form} errors={errors} onChange={(field, value) => set(field)(value)} />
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
