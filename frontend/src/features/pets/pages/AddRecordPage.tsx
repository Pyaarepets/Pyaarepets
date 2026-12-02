import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useFrappeFileUpload } from "frappe-react-sdk";
import { PageBody, TopBar } from "@/components/AppShell";
import { Disclaimer } from "@/components/Disclaimer";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, Switch, TextField } from "@/components/ui";
import { RECORD_TYPES, useAddRecord, usePet, type RecordType } from "@/features/pets/api";
import { cx } from "@/lib/cx";
import { todayISO } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const TITLE_LABEL: Partial<Record<RecordType, string>> = {
  Vaccination: "Vaccine",
  Deworming: "Product",
  Medication: "Medicine",
  "Vet Visit": "Reason for visit",
  "Allergy / Condition": "Allergy or condition",
};
const MAX_FILE_MB = 15;

type Errors = Partial<Record<"title" | "weight" | "date" | "next" | "file", string>>;

/** PP-06 Add health record: type-specific fields, optional reminder and attachment. */
export default function AddRecordPage() {
  usePageTitle("Add record");
  const { pet: id = "" } = useParams();
  const navigate = useNavigate();
  const { data: pet } = usePet(id);
  const add = useAddRecord();
  const upload = useFrappeFileUpload();
  const [type, setType] = useState<RecordType>("Vaccination");
  const [title, setTitle] = useState("");
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(todayISO());
  const [clinic, setClinic] = useState("");
  const [remind, setRemind] = useState(true);
  const [next, setNext] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const isWeight = type === "Weight";

  function validate(): Errors {
    const found: Errors = {};
    if (!isWeight && !title.trim()) found.title = "Enter what was given or done";
    const kg = Number(weight);
    if (isWeight && !(kg > 0 && kg <= 200)) found.weight = "Enter a weight between 0.01 and 200 kg";
    if (!date) found.date = "Choose a date";
    else if (date > todayISO()) found.date = "The date can't be in the future";
    if (remind && next && next <= date) found.next = "Next due must be after the record date";
    if (file && file.size > MAX_FILE_MB * 1024 * 1024) found.file = `Files can be up to ${MAX_FILE_MB} MB`;
    return found;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const record = await add.call({
        pet: id,
        record_type: type,
        title: isWeight ? "Weight" : title.trim(),
        record_date: date,
        weight_kg: isWeight ? Number(weight) : null,
        clinic_or_vet: clinic.trim() || null,
        next_due_date: remind && next ? next : null,
        remind: remind && !!next,
      });
      if (file) {
        await upload.upload(file, {
          doctype: "Pet Health Record",
          docname: record.name,
          fieldname: "attachment",
          isPrivate: true,
        });
      }
      navigate(`/pets/${id}/timeline`);
    } catch {
      // shown by ErrorAlert
    }
  }

  const count = Object.keys(errors).length;
  return (
    <>
      <TopBar title="Add record" subtitle={pet ? `For ${pet.pet_name}` : undefined} back={`/pets/${id}/timeline`} />
      <PageBody>
        <Card>
          <form noValidate onSubmit={submit} className="space-y-5">
            {count > 0 && <Alert>Please fix {count} field{count > 1 ? "s" : ""}.</Alert>}
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Type</legend>
              <div className="flex flex-wrap gap-2">
                {RECORD_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={t === type}
                    onClick={() => setType(t)}
                    className={cx(
                      "rounded-full border px-3.5 py-1.5 text-sm font-semibold",
                      t === type ? "border-brand bg-brand-tint text-brand-text" : "border-line bg-card text-ink-muted",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </fieldset>
            {isWeight ? (
              <TextField
                label="Weight (kg)"
                inputMode="decimal"
                placeholder="e.g. 29.6"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                error={errors.weight}
              />
            ) : (
              <TextField
                label={TITLE_LABEL[type] ?? "Title"}
                value={title}
                maxLength={100}
                onChange={(e) => setTitle(e.target.value)}
                error={errors.title}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Date" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} />
              <TextField label="Clinic or vet (optional)" value={clinic} maxLength={100} onChange={(e) => setClinic(e.target.value)} />
            </div>
            {!isWeight && (
              <div className="rounded-lg border border-line p-4">
                <Switch
                  label="Remind me when the next one is due"
                  description="In-app and email, 7 days and 1 day before"
                  checked={remind}
                  onChange={setRemind}
                />
                {remind && (
                  <TextField label="Next due (optional)" type="date" min={date} value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} />
                )}
              </div>
            )}
            <div>
              <label htmlFor="record-file" className="mb-1.5 block text-sm font-medium">
                Attachment (PDF, JPG or PNG, up to {MAX_FILE_MB} MB)
              </label>
              <input
                id="record-file"
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm"
              />
              {errors.file && <p className="mt-1.5 text-sm text-danger">{errors.file}</p>}
            </div>
            <Disclaimer />
            <ErrorAlert error={add.error || upload.error} />
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" loading={add.loading || upload.loading}>
                Save record
              </Button>
            </div>
          </form>
        </Card>
      </PageBody>
    </>
  );
}
