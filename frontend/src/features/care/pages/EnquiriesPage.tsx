import { useState } from "react";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, EmptyState, Loading, StatusPill, Tabs } from "@/components/ui";
import { useMyEnquiries, useUpdateMyEnquiry, type MyEnquiry } from "@/features/care/api";
import { formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const APPOINTMENT = new Set(["Appointment Proposed", "Confirmed", "Completed", "No Show"]);
const OPEN = new Set(["Submitted", "Responded", "Appointment Proposed", "Confirmed"]);

/** PP-14/15 Enquiries and appointments: status, provider reply, confirm or cancel. */
export default function EnquiriesPage() {
  usePageTitle("Enquiries");
  const [tab, setTab] = useState<"enquiries" | "appointments">("enquiries");
  const { data, error } = useMyEnquiries();
  const update = useUpdateMyEnquiry();
  const list = (data ?? []).filter((e) => tab === "enquiries" || APPOINTMENT.has(e.status));

  async function act(e: MyEnquiry, action: "confirm" | "cancel") {
    try {
      await update.call({ name: e.name, action });
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <>
      <TopBar title="Enquiries" subtitle="Messages with providers" />
      <PageBody>
        <Tabs
          label="Enquiries"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "enquiries", label: "Enquiries" },
            { value: "appointments", label: "Appointments" },
          ]}
        />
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
                    {e.service_name ?? "Enquiry"} · {e.pet_name}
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
      </PageBody>
    </>
  );
}
