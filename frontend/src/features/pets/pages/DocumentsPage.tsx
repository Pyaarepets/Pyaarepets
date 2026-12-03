import { useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, EmptyState, FileButton, Loading, Note } from "@/components/ui";
import { useDocuments, useFileActions, usePet } from "@/features/pets/api";
import { formatDate } from "@/lib/format";
import { useUpload } from "@/lib/frappe";
import { usePageTitle } from "@/lib/usePageTitle";

export default function DocumentsPage() {
  usePageTitle("Documents");
  const { pet: id = "" } = useParams();
  const { data: pet } = usePet(id);
  const { data: docs, error } = useDocuments(id);
  const { remove, error: removeError } = useFileActions();
  const upload = useUpload();

  return (
    <>
      <TopBar
        title="Documents"
        subtitle={pet ? `${pet.pet_name} · private to you` : undefined}
        back={`/pets/${id}`}
        action={
          <FileButton
            primary
            label="Upload"
            onFile={(file) => upload.upload(file, { doctype: "Pet", docname: id, isPrivate: true }).catch(() => undefined)}
          />
        }
      />
      <PageBody>
        <Note icon="lock">Only you can open these. Files you attach to a health record appear here too.</Note>
        <ErrorAlert error={error || upload.error || removeError} />
        {upload.loading && <Loading label="Uploading…" />}
        {!docs && !error && <Loading />}
        {docs && !docs.length && <EmptyState icon="file" title="No documents yet">Upload prescriptions, vaccination cards or lab reports.</EmptyState>}
        {docs && docs.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
            {docs.map((d) => (
              <li key={d.name} className="flex items-center gap-3 px-4 py-3">
                <Icon name="file" className="h-5 w-5 text-brand-text" />
                <a href={d.file_url} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{d.file_name}</span>
                  <span className="block text-sm text-ink-muted">
                    {formatDate(d.creation)} · {d.attached_to_doctype === "Pet" ? "Document" : "Health record"}
                  </span>
                </a>
                <Button variant="ghost" className="h-9 px-3 text-sm" aria-label={`Delete ${d.file_name}`} onClick={() => remove(d.name).catch(() => undefined)}>
                  <Icon name="trash" className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-ink-muted">PDF, JPG or PNG up to 15 MB.</p>
      </PageBody>
    </>
  );
}
