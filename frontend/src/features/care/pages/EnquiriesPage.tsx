import { useSearchParams } from "react-router-dom";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, EmptyState, Loading, StatusPill } from "@/components/ui";
import { useMyEnquiries, useUpdateEnquiry, type Enquiry } from "@/features/care/api";
import { InboxLayout } from "@/features/inbox/components/InboxLayout";
import { formatDateTime } from "@/lib/format";

const APPOINTMENT = new Set(["Appointment Proposed", "Confirmed", "Completed", "No Show"]);
const OPEN = new Set(["Submitted", "Responded", "Appointment Proposed", "Confirmed"]);
/** Inbox, Enquiries and Appointments tabs for a Pet Parent: status, reply, confirm or cancel. */
export default function EnquiriesPage() {
  const [params] = useSearchParams();
  const tab = params.get("tab") === "appointments" ? "appointments" : "enquiries";
  const { data, error } = useMyEnquiries();
  const update = useUpdateEnquiry();
  const list = (data ?? []).filter((e) => tab === "enquiries" || APPOINTMENT.has(e.status));
  const act = (e: Enquiry, action: "confirm" | "cancel") => update.call({ name: e.name, action }).catch(() => undefined);

  return (
    <InboxLayout tab={tab} business={false}>
      <ErrorAlert error={error || update.error} />
      {!data && !error && <Loading />}
      {data && !list.length && (
        <EmptyState icon="chat" title={tab === "enquiries" ? "No enquiries yet" : "No appointments yet"}>
          Find a verified provider and send an enquiry. Their reply appears here.
        </EmptyState>
      )}
      <ul className="space-y-3">
        {list.map((e) => (
          <li key={e.name} className="rounded-lg border border-line bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{e.provider_name}</h2>
                <p className="text-sm text-ink-muted">
                  {e.service ?? "Enquiry"} · {e.pet_name}
                  {e.appointment_on && ` · ${formatDateTime(e.appointment_on)}`}
                </p>
              </div>
              <StatusPill status={e.status} />
            </div>
            {e.provider_reply && <p className="mt-3 rounded-md bg-sunken px-3 py-2 text-sm">“{e.provider_reply}”</p>}
            {OPEN.has(e.status) && (
              <div className="mt-3 flex gap-2">
                {e.status === "Appointment Proposed" && (
                  <Button className="h-9 px-3 text-sm" loading={update.loading} onClick={() => act(e, "confirm")}>
                    Confirm
                  </Button>
                )}
                <Button variant="secondary" className="h-9 px-3 text-sm" onClick={() => act(e, "cancel")}>
                  Cancel {e.status === "Confirmed" ? "appointment" : "enquiry"}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </InboxLayout>
  );
}
