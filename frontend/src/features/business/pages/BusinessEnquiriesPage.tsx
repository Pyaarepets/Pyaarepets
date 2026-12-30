import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, Card, EmptyState, Loading, StatusPill, Tabs, TextAreaField, TextField } from "@/components/ui";
import { BranchSwitcher } from "@/features/business/components/BranchSwitcher";
import { ScopeChips, useScope } from "@/features/business/components/ScopeChips";
import { chooseScope, useScopeChoice } from "@/features/business/useBranch";
import { STATUS_LABELS, useBusinessEnquiries, type InboxEnquiry } from "@/features/business/api";
import { useEnquiryActions, useUpdateEnquiry, type EnquiryAction, type EnquiryStatus } from "@/features/care/api";
import { InboxLayout } from "@/features/inbox/components/InboxLayout";
import { cx } from "@/lib/cx";
import { formatAge, formatDate, formatDateTime, todayISO } from "@/lib/format";
import { formatMobileForDisplay } from "@/lib/validation";

const OPEN = new Set(["Submitted", "Responded", "Appointment Proposed"]);
const BASE = "/business/enquiries";
const PAGE = 50;
const CLOSED = new Set(["Completed", "No Show", "Declined", "Cancelled"]);

/**
 * Inbox, Enquiries and Appointments tabs for a business. `?status=` or `?received=today` narrows the
 * list (links from the dashboard) and `?enquiry=` opens one.
 */
export default function BusinessEnquiriesPage() {
  const [params] = useSearchParams();
  const tab = params.get("tab") === "appointments" ? "appointments" : "enquiries";
  const status = params.get("status") as EnquiryStatus | null;
  const receivedToday = params.get("received") === "today";
  const [selected, setSelected] = useState<string | null>(params.get("enquiry"));
  const scope = useScopeChoice();
  const counts = useScope(scope);
  const [limit, setLimit] = useState(PAGE);
  const linked = params.get("enquiry") ?? undefined;
  const asked = {
    ...(counts.business && { business: counts.business }),
    ...(limit > PAGE && { closed_limit: limit }),
    ...(linked && { enquiry: linked }),
  };
  const { data, error } = useBusinessEnquiries(true, Object.keys(asked).length ? asked : undefined);
  const more = (data ?? []).filter((e) => CLOSED.has(e.status)).length >= limit;
  const list = (data ?? []).filter(
    (e) =>
      (tab === "enquiries" ? e.status !== "Confirmed" : e.status === "Confirmed") &&
      (!status || e.status === status) &&
      (!receivedToday || e.creation.startsWith(todayISO())),
  );
  const current = list.find((e) => e.name === selected) ?? list[0];
  const awaiting = (data ?? []).filter((e) => e.status === "Submitted").length;
  const filter = status ? STATUS_LABELS[status] : receivedToday ? "Received today" : null;
  const showAll = tab === "appointments" ? `${BASE}?tab=appointments` : BASE;

  return (
    <InboxLayout tab={tab} business subtitle={data ? `${awaiting} awaiting your reply${counts.many ? ` · ${counts.label}` : ""}` : undefined}>
      <BranchSwitcher />
      {counts.many && <ScopeChips value={scope} onChange={chooseScope} />}
      <ErrorAlert error={error} />
      {filter && (
        <p className="text-sm text-ink-muted">
          Showing: <span className="font-semibold text-ink">{filter}</span> ·{" "}
          <Link to={showAll} className="font-semibold text-brand-text">
            Show all
          </Link>
        </p>
      )}
      {!data && !error && <Loading />}
      {data && !list.length && (
        <EmptyState icon="chat" title={filter ? "No matching enquiries" : tab === "enquiries" ? "No enquiries yet" : "No confirmed appointments"}>
          {filter ? `Nothing is "${filter}" right now.` : "Parents find you in Find care once you're approved."}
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
                  className={cx("w-full rounded-lg border bg-card px-4 py-3 text-left", e.name === current?.name ? "border-brand" : "border-line")}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {e.branch && `${e.branch}: `}{e.shared.parent_name} · {e.pet_name}
                    </span>
                    <StatusPill status={e.status} label={STATUS_LABELS[e.status]} />
                  </span>
                  <span className="block text-sm text-ink-muted">
                    {e.service ?? "Enquiry"} · received {formatDate(e.creation, { year: undefined })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {current && <EnquiryDetail key={current.name} enquiry={current} />}
        </div>
      )}
      {more && (
        <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
          Load older enquiries
        </Button>
      )}
    </InboxLayout>
  );
}

const firstName = (name: string) => name.split(" ")[0];

/** One line saying what happens next, for each status. */
function nextStep(e: InboxEnquiry) {
  const name = firstName(e.shared.parent_name);
  const when = formatDateTime(e.appointment_on);
  return {
    Submitted: `${name} is waiting for your reply. Reply or propose a time.`,
    Responded: `You replied. Propose a time when you're ready, or wait for ${name}.`,
    "Appointment Proposed": `You proposed ${when}. Waiting for ${name} to accept.`,
    Confirmed: `Appointment on ${when}. After the visit, tell us how it went.`,
    Completed: `Visit completed on ${when}.`,
    "No Show": `${name} didn't turn up on ${when}.`,
    Declined: "You declined this enquiry.",
    Cancelled: `${name} cancelled this enquiry.`,
  }[e.status];
}

function EnquiryDetail({ enquiry: e }: { enquiry: InboxEnquiry }) {
  const update = useUpdateEnquiry();
  const [declining, setDeclining] = useState(false);
  const s = e.shared;
  const name = firstName(s.parent_name);

  async function act(action: EnquiryAction, values: { reply?: string; appointment_on?: string } = {}) {
    await update.call({ name: e.name, action, reply: values.reply || null, appointment_on: values.appointment_on || null });
  }

  return (
    <Card className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {e.branch && `${e.branch}: `}{s.parent_name} · {e.pet_name}
        </h2>
        <StatusPill status={e.status} label={STATUS_LABELS[e.status]} />
      </div>
      <section aria-label="What's next" className="rounded-lg bg-brand-tint px-4 py-3 text-brand-text">
        <h3 className="text-xs font-semibold uppercase tracking-wide">What's next</h3>
        <p className="mt-1">{nextStep(e)}</p>
        {e.status === "Confirmed" && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button loading={update.loading} onClick={() => act("complete").catch(() => undefined)}>
              Completed
            </Button>
            <Button variant="secondary" onClick={() => act("no_show").catch(() => undefined)}>
              Didn't turn up
            </Button>
          </div>
        )}
      </section>
      <ErrorAlert error={update.error} />

      <Section title="Request">
        <dl className="grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
          <Field term="Service">{e.service ?? "Not given"}</Field>
          {e.preferred_time && <Field term="Preferred time">{e.preferred_time}</Field>}
          <Field term="Received">{formatDateTime(e.creation)}</Field>
          {e.appointment_on && <Field term="Appointment">{formatDateTime(e.appointment_on)}</Field>}
          <Field term={`${name}'s message`}>“{e.message}”</Field>
          {e.provider_reply && <Field term="Your reply">“{e.provider_reply}”</Field>}
        </dl>
      </Section>

      <Section title={`Pet (shared by ${name})`}>
        <div className="space-y-1 text-sm">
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
          {!s.records.length && (
            <p className="flex items-center gap-1 text-ink-muted">
              <Icon name="lock" className="h-3.5 w-3.5" /> Health records not shared
            </p>
          )}
          {s.phone && (
            <p className="text-ink-muted">
              Phone: {formatMobileForDisplay(s.phone)} ·{" "}
              <a href={`tel:${s.phone}`} className="font-semibold text-brand-text">
                Call
              </a>
            </p>
          )}
        </div>
      </Section>

      {OPEN.has(e.status) && (
        <Section title="Your response">
          <Respond loading={update.loading} onSend={act} />
          <button type="button" onClick={() => setDeclining(true)} className="mt-3 text-sm font-semibold text-danger">
            Decline this enquiry
          </button>
        </Section>
      )}

      <PrivateNote enquiry={e} />

      <Sheet open={declining} onClose={() => setDeclining(false)} title={`Decline ${name}'s enquiry?`}>
        <p className="text-sm text-ink-muted">{name} will be told you can't take it.</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row-reverse">
          <Button
            variant="danger"
            className="sm:flex-1"
            loading={update.loading}
            onClick={() => act("decline").then(() => setDeclining(false), () => setDeclining(false))}
          >
            Decline
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={() => setDeclining(false)}>
            Keep
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}

type Mode = "reply" | "propose";

/** Reply with a message, or propose an appointment (with an optional message). */
function Respond({ loading, onSend }: { loading: boolean; onSend: (action: EnquiryAction, values: { reply?: string; appointment_on?: string }) => Promise<void> }) {
  const [mode, setMode] = useState<Mode>("reply");
  const [message, setMessage] = useState("");
  const [when, setWhen] = useState("");
  const [problem, setProblem] = useState("");

  async function send() {
    if (mode === "reply" && !message.trim()) return setProblem("Write a reply first.");
    if (mode === "propose" && !when) return setProblem("Choose a date and time to propose.");
    setProblem("");
    try {
      await onSend(mode, { reply: message.trim(), appointment_on: mode === "propose" ? `${when.replace("T", " ")}:00` : undefined });
      setMessage("");
      setWhen("");
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <div className="space-y-3">
      <Tabs
        label="How to respond"
        tabs={[
          { value: "reply", label: "Reply with a message" },
          { value: "propose", label: "Propose an appointment" },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setProblem("");
        }}
      />
      {mode === "propose" && <TextField label="Date & time" type="datetime-local" value={when} onChange={(ev) => setWhen(ev.target.value)} />}
      <TextAreaField
        label={mode === "reply" ? "Message" : "Message (optional)"}
        rows={3}
        value={message}
        onChange={(ev) => setMessage(ev.target.value)}
        placeholder="Write a message…"
      />
      {problem && <p className="text-sm text-danger">{problem}</p>}
      <Button loading={loading} onClick={send}>
        {mode === "reply" ? "Send reply" : "Send proposed time"}
      </Button>
    </div>
  );
}

function PrivateNote({ enquiry: e }: { enquiry: InboxEnquiry }) {
  const notes = useEnquiryActions();
  const [note, setNote] = useState(e.internal_note ?? "");
  return (
    <Section title="Private note">
      <TextAreaField label="Private note" rows={2} value={note} onChange={(ev) => setNote(ev.target.value)} hint="Only your team sees this." />
      <ErrorAlert error={notes.error} />
      <Button
        variant="secondary"
        className="mt-2 h-9 px-3 text-sm"
        loading={notes.loading}
        onClick={() => notes.update(e.name, { internal_note: note.trim() || null }).catch(() => undefined)}
      >
        Save note
      </Button>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h3>
      {children}
    </section>
  );
}

function Field({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-muted">{term}</dt>
      <dd>{children}</dd>
    </>
  );
}
