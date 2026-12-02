import { type ChangeEvent } from "react";
import { useFrappeFileUpload } from "frappe-react-sdk";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { StatusPill } from "@/components/ui";
import { useAttachEvidence, type Business } from "@/features/business/api";

/** PR-03/04 evidence checklist: upload a private file for each item; reviewers mark them. */
export function EvidenceChecklist({ business, onChange }: { business: Business; onChange: (b: Business) => void }) {
  const upload = useFrappeFileUpload();
  const attach = useAttachEvidence();
  const editable = ["Draft", "More Info Needed"].includes(business.status);

  async function onFile(evidenceName: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const uploaded = await upload.upload(file, { doctype: "Service Provider", docname: business.name, isPrivate: true });
      onChange(await attach.call({ evidence_name: evidenceName, file_url: uploaded.file_url }));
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
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{item.evidence_name}</span>
              <span className="block text-sm text-ink-muted">{item.reviewer_note || (item.file ? "Uploaded" : "Not uploaded yet")}</span>
            </span>
            {item.file && <StatusPill status={item.review_status} />}
            {editable && (
              <label className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-line px-3 text-sm font-semibold">
                {item.file ? "Replace" : "Upload"}
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label={`Upload ${item.evidence_name}`}
                  onChange={(e) => onFile(item.evidence_name, e)}
                />
              </label>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-muted">Files are private to you and our verification team.</p>
      <ErrorAlert error={upload.error || attach.error} />
    </div>
  );
}
