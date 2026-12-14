import { useState } from "react";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, Loading, StatusPill, Tabs, TextAreaField, TextField } from "@/components/ui";
import { useBusinessEnquiries, type InboxEnquiry } from "@/features/business/api";
import { useEnquiryActions, useUpdateEnquiry, type EnquiryAction } from "@/features/care/api";
import { cx } from "@/lib/cx";
import { formatAge, formatDate, formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import { formatMobileForDisplay } from "@/lib/validation";

const OPEN = new Set(["Submitted", "Responded", "Appointment Proposed"]);

/** enquiry inbox and appointments (complete or no-show). */
export default function BusinessEnquiriesPage() {
  usePageTitle("Enquiries");
  const [tab, setTab] = useState<"inbox" | "appointments">("inbox");
  const [selected, setSelected] = useState<string | null>(null);
  const { data, error } = useBusinessEnquiries();
  const list = (data ?? []).filter((e) => (tab === "inbox" ? e.status !== "Confirmed" : e.status === "Confirmed"));
  const current = list.find((e) => e.name === selected) ?? list[0];
  const awaiting = (data ?? []).filter((e) => e.status === "Submitted").length;

  return (
    <>
      <TopBar title="Enquiries" subtitle={data ? `${awaiting} awaiting your reply` : undefined} back="/business" />
      <PageBody>
        <Tabs<"inbox" | "appointments">
          label="Enquiries"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "inbox", label: "Inbox" },
            { value: "appointments", label: "Appointments" },
          ]}
        />
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && !list.length && (
          <EmptyState icon="chat" title={tab === "inbox" ? "No enquiries yet" : "No confirmed appointments"}>
            Parents find you in Find care once you're approved.
          </EmptyState>
        )}
        {list.length > 0 && (
          <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
            <ul className="space-y-2" aria-label="Enquiries">
              {list.map((e) => (
                <li key={e.name}>
                  <button
                    type="button"
                    aria-current={e.name === current?.name || undefined}
                    onClick={() => setSelected(e.name)}
                    className={cx(
                      "w-full rounded-lg border bg-card px-4 py-3 text-left",
                      e.name === current?.name ? "border-brand" : "border-line",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {e.shared.parent_name} · {e.pet_name}
                      </span>
                      <StatusPill status={e.status} />
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {e.service ?? "Enquiry"} · {formatDate(e.creation, { year: undefined })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {current && <EnquiryDetail key={current.name} enquiry={current} />}
          </div>
        )}
      </PageBody>
    </>
  );
}

function EnquiryDetail({ enquiry: e }: { enquiry: InboxEnquiry }) {
  const update = useUpdateEnquiry();
  const notes = useEnquiryActions();
  const [reply, setReply] = useState("");
  const [when, setWhen] = useState("");
  const [note, setNote] = useState(e.internal_note ?? "");
  const [problem, setProblem] = useState("");

  async function act(action: EnquiryAction) {
    if (action === "reply" && !reply.trim()) return setProblem("Write a reply first.");
    if (action === "propose" && !when) return setProblem("Choose a date and time to propose.");
    setProblem("");
    try {
      await update.call({ name: e.name, action, reply: reply.trim() || null, appointment_on: when ? `${when.replace("T", " ")}:00` : null });
      setReply("");
      setWhen("");
    } catch {
      // shown by ErrorAlert
    }
  }

  const s = e.shared;
  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{s.parent_name}</h2>
          <p className="text-sm text-ink-muted">
            {e.service ?? "Enquiry"}
            {e.preferred_time && ` · prefers ${e.preferred_time}`}
            {e.appointment_on && ` · ${formatDateTime(e.appointment_on)}`}
          </p>
        </div>
        <StatusPill status={e.status} />
      </div>
      <section className="rounded-lg bg-sunken p-3 text-sm">
        <p className="font-semibold">
          {e.pet_name} · {s.species}
          {s.breed && ` · ${s.breed}`}
          {s.date_of_birth && ` · ${formatAge(s.date_of_birth)}`}
        </p>
        {s.records.map((r) => (
          <p key={`${r.record_type}-${r.title}-${r.record_date}`} className="text-ink-muted">
            {r.record_type}: {r.title} · {formatDate(r.record_date)}
          </p>
        ))}
        {s.phone && <p className="text-ink-muted">Phone: {formatMobileForDisplay(s.phone)}</p>}
        {!s.records.length && (
          <p className="flex items-center gap-1 text-ink-muted">
            <Icon name="lock" className="h-3.5 w-3.5" /> Health records not shared
          </p>
        )}
      </section>
      <p>{e.message}</p>
      {e.provider_reply && <p className="rounded-md bg-brand-tint px-3 py-2 text-sm text-brand-text">You: “{e.provider_reply}”</p>}

      {OPEN.has(e.status) && (
        <div className="space-y-3">
          <TextAreaField label="Reply" rows={3} value={reply} onChange={(ev) => setReply(ev.target.value)} placeholder="Write a reply…" />
          <TextField label="Propose a time (optional)" type="datetime-local" value={when} onChange={(ev) => setWhen(ev.target.value)} />
          {problem && <p className="text-sm text-danger">{problem}</p>}
          <div className="flex flex-wrap gap-2">
            <Button loading={update.loading} onClick={() => act(when ? "propose" : "reply")}>
              {when ? "Propose time" : "Send reply"}
            </Button>
            <Button variant="secondary" onClick={() => act("decline")}>
              Decline
            </Button>
          </div>
        </div>
      )}
      {e.status === "Confirmed" && (
        <div className="flex flex-wrap gap-2">
          <Button loading={update.loading} onClick={() => act("complete")}>
            Mark completed
          </Button>
          <Button variant="secondary" onClick={() => act("no_show")}>
            No-show
          </Button>
        </div>
      )}
      <ErrorAlert error={update.error || notes.error} />

      <div className="border-t border-line pt-4">
        <TextAreaField
          label="Internal note"
          rows={2}
          value={note}
          onChange={(ev) => setNote(ev.target.value)}
          hint="Only your team sees this."
        />
        <Button
          variant="secondary"
          className="mt-2 h-9 px-3 text-sm"
          loading={notes.loading}
          onClick={() => notes.update(e.name, { internal_note: note.trim() || null }).catch(() => undefined)}
        >
          Save note
        </Button>
      </div>
    </Card>
  );
}
