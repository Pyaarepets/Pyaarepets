import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { FileButton, StatusPill } from "@/components/ui";
import { EDITABLE, useBusinessActions, type Business } from "@/features/business/api";
import { useUpload } from "@/lib/frappe";

/** Upload a private file for each checklist item; the verification team reviews them. */
/** Within 30 days of the expiry date, a renewal can be uploaded. */
const expiresSoon = (date?: string | null) => !!date && new Date(date).getTime() - Date.now() <= 30 * 86_400_000;

export function EvidenceChecklist({ business }: { business: Business }) {
  const upload = useUpload();
  const { update, error } = useBusinessActions();
  const editable = EDITABLE.includes(business.status);

  async function onFile(row: string, file: File) {
    try {
      const { file_url } = await upload.upload(file, { doctype: "Service Provider", docname: business.name, isPrivate: true });
      await update(business.name, {
        evidence: business.evidence.map((e) => (e.name === row ? { ...e, file: file_url } : e)),
      });
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <div>
      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
        {business.evidence.map((item) => (
          <li key={item.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Icon name={item.file ? "check" : "file"} className={item.file ? "h-5 w-5 text-success" : "h-5 w-5 text-ink-muted"} />
            <span className="min-w-0 flex-1 basis-48">
              <span className="block font-semibold">{item.evidence_name}{item.is_mandatory ? "" : " (optional)"}</span>
              {item.expires_on && <span className="block text-sm text-ink-muted">{item.review_status === "Expired" ? "Expired on" : "Valid until"} {item.expires_on}</span>}
              <span className="block text-sm text-ink-muted">{item.reviewer_note || (item.file ? "Uploaded" : "Not uploaded yet")}</span>
            </span>
            {item.file && <StatusPill status={item.review_status} />}
            {(editable || item.review_status === "Expired" || expiresSoon(item.expires_on)) && <FileButton label={`${item.file ? "Replace" : "Upload"} ${item.evidence_name}`} onFile={(f) => onFile(item.name, f)} />}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-muted">Files are private to you and our verification team.</p>
      <ErrorAlert error={upload.error || error} />
    </div>
  );
}
