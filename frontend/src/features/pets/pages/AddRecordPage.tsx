import { useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { Disclaimer } from "@/components/Disclaimer";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, ChipGroup, FileButton, Switch, TextField } from "@/components/ui";
import { CONDITION_STATUSES, RECORD_TYPES, usePet, useRecordActions, type ConditionStatus, type RecordType } from "@/features/pets/api";
import { CONDITION } from "@/features/pets/records";
import { todayISO } from "@/lib/format";
import { useUpload } from "@/lib/frappe";
import { usePageTitle } from "@/lib/usePageTitle";

const TITLE_LABEL: Partial<Record<RecordType, string>> = {
  Vaccination: "Vaccine",
  Deworming: "Product",
  Medication: "Medicine",
  "Vet Visit": "Reason for visit",
  [CONDITION]: "Allergy or condition",
};
const MAX_FILE_MB = 15;

type Errors = Partial<Record<"title" | "weight" | "date" | "next" | "file", string>>;

export default function AddRecordPage() {
  usePageTitle("Add health record");
  const { pet: id = "" } = useParams();
  const navigate = useNavigate();
  const { data: pet } = usePet(id);
  const { create, loading, error } = useRecordActions();
  const upload = useUpload();
  const [params] = useSearchParams();
  const asked = params.get("type") as RecordType | null;
  const [type, setType] = useState<RecordType>(asked && RECORD_TYPES.includes(asked) ? asked : "Vaccination");
  const [title, setTitle] = useState("");
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(todayISO());
  const [clinic, setClinic] = useState("");
  const [remind, setRemind] = useState(true);
  const [next, setNext] = useState("");
  const [status, setStatus] = useState<ConditionStatus>("Ongoing");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const isWeight = type === "Weight";
  const isCondition = type === CONDITION;
  // Weights and conditions have no "next due" date.
  const hasNextDue = !isWeight && !isCondition;

  function validate(): Errors {
    const found: Errors = {};
    const kg = Number(weight);
    if (!isWeight && !title.trim()) found.title = "Enter what was given or done";
    if (isWeight && !(kg > 0 && kg <= 200)) found.weight = "Enter a weight between 0.01 and 200 kg";
    if (!date) found.date = "Choose a date";
    else if (date > todayISO()) found.date = "The date can't be in the future";
    if (hasNextDue && next && next <= date) found.next = "Next due must be after the record date";
    if (file && file.size > MAX_FILE_MB * 1024 * 1024) found.file = `Files can be up to ${MAX_FILE_MB} MB`;
    return found;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const record = await create({
        pet: id,
        record_type: type,
        title: isWeight ? "Weight" : title.trim(),
        record_date: date,
        weight_kg: isWeight ? Number(weight) : null,
        clinic_or_vet: clinic.trim() || null,
        next_due_date: hasNextDue ? next || null : null,
        remind_on_due: hasNextDue && remind && next ? 1 : 0,
        condition_status: isCondition ? status : null,
      });
      if (file) {
        await upload.upload(file, { doctype: "Pet Health Record", docname: record.name, fieldname: "attachment", isPrivate: true });
      }
      navigate(`/pets/${id}/timeline`, { replace: true });
    } catch {
      // shown by ErrorAlert
    }
  }

  const count = Object.keys(errors).length;
  return (
    <>
      <TopBar title="Add health record" subtitle={pet ? `For ${pet.pet_name}` : undefined} back={`/pets/${id}`} />
      <PageBody>
        <Card>
          <form noValidate onSubmit={submit} className="space-y-5">
            {count > 0 && <Alert>Please fix {count} field{count > 1 ? "s" : ""}.</Alert>}
            <div>
              <p className="mb-2 text-sm font-medium">Record type</p>
              <ChipGroup label="Record type" options={RECORD_TYPES} value={type} onChange={setType} />
            </div>
            {isWeight ? (
              <TextField label="Weight (kg)" inputMode="decimal" placeholder="e.g. 29.6" value={weight} onChange={(e) => setWeight(e.target.value)} error={errors.weight} />
            ) : (
              <TextField label={TITLE_LABEL[type] ?? "Title"} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label={isCondition ? "Diagnosed on" : "Date"}
                hint={isCondition ? "The date a vet confirmed it, or when you first noticed it." : undefined}
                type="date"
                max={todayISO()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                error={errors.date}
              />
              <TextField label="Clinic or vet (optional)" value={clinic} maxLength={100} onChange={(e) => setClinic(e.target.value)} />
            </div>
            {isCondition && (
              <div>
                <p className="mb-2 text-sm font-medium">Status</p>
                <ChipGroup label="Status" options={CONDITION_STATUSES} value={status} onChange={setStatus} />
                <p className="mt-2 text-sm text-ink-muted">
                  Allergies and conditions have no next due date. They stay on {pet?.pet_name ?? "your pet"}&apos;s timeline, and on a shared passport if you choose, with their status.
                </p>
              </div>
            )}
            {hasNextDue && (
              <div className="rounded-lg border border-line p-4">
                <TextField label="Next due (optional)" type="date" min={date} value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} />
                <Switch label="Remind me before it's due" description="In the app and by email: 7 days before, 1 day before and on the due date" checked={remind} onChange={setRemind} />
              </div>
            )}
            <div>
              <p className="mb-1.5 text-sm font-medium">Attach file (optional)</p>
              <div className="flex flex-wrap items-center gap-3">
                <FileButton label={file ? "Change file" : "Attach file"} onFile={setFile} />
                {file && <span className="min-w-0 truncate text-sm">{file.name}</span>}
              </div>
              <p className="mt-1.5 text-sm text-ink-muted">PDF, JPG or PNG up to {MAX_FILE_MB} MB. Only you can open it.</p>
              {errors.file && <p className="mt-1.5 text-sm text-danger">{errors.file}</p>}
            </div>
            <Disclaimer />
            <ErrorAlert error={error || upload.error} />
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" loading={loading || upload.loading}>
                Save record
              </Button>
            </div>
          </form>
        </Card>
      </PageBody>
    </>
  );
}
