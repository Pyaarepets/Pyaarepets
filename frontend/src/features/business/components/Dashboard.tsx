import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Card, ChipGroup, Loading } from "@/components/ui";
import { inboxLink, useBusinessDashboard, type Business, type ReportRow } from "@/features/business/api";
import { Stat } from "@/features/business/components/Stat";
import { addMonths, daysUntil, formatClock, formatDateTime, formatMonth, timeAgo, todayISO } from "@/lib/format";

const INBOX = "/business/enquiries";
const UPCOMING = [
  { value: "1", label: "Tomorrow" },
  { value: "7", label: "Next 7 days" },
  { value: "30", label: "Next 30 days" },
] as const;
type Range = (typeof UPCOMING)[number]["value"];

/** An approved business's dashboard: today, this month against last month, what's coming up and the listing. */
export function Dashboard({ business }: { business: Business }) {
  const { data, error } = useBusinessDashboard();
  const [range, setRange] = useState<Range>("7");
  const today = todayISO();
  const lastMonth = formatMonth(addMonths(today, -1));
  const todo = [
    !business.description && "Add a description",
    !business.rates.length && "Add a rate card",
    !business.hours.length && "Add opening hours",
  ].filter(Boolean);

  return (
    <>
      <TopBar title="Dashboard" subtitle={`${business.business_name} · ${business.area}`} />
      <PageBody>
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && (
          <>
            <Section title="Today">
              <StatGrid>
                <Stat label="Waiting for your reply" value={data.today.waiting.length} to={`${INBOX}?status=Submitted`} />
                <Stat label="Appointments" value={data.today.appointments.length} to={`${INBOX}?tab=appointments`} />
                <Stat label="New today" value={data.today.new} to={`${INBOX}?received=today`} />
              </StatGrid>
              <RowList title="Today's appointments" rows={data.today.appointments} empty="Nothing today." detail={(r) => formatClock(r.appointment_on ?? "")} />
              {data.today.waiting.length > 0 && <RowList title="Reply soon" rows={data.today.waiting} detail={(r) => `asked ${timeAgo(r.received)}`} />}
            </Section>

            <Section
              title={`This month (${formatMonth(today)})`}
              aside={
                <AsideLink to="/business/reports">Full report</AsideLink>
              }
            >
              <p className="-mt-2 text-sm text-ink-muted">vs {lastMonth}</p>
              <StatGrid>
                {(
                  [
                    ["Enquiries", "enquiries"],
                    ["Appointments", "appointments"],
                    ["Completed", "completed"],
                  ] as const
                ).map(([label, key]) => (
                  <Stat
                    key={key}
                    label={label}
                    value={data.month[key]}
                    to="/business/reports"
                    change={data.last_month[key] ? { by: data.month[key] - data.last_month[key], vs: lastMonth } : undefined}
                  />
                ))}
              </StatGrid>
              {data.month.enquiries ? (
                <div className="space-y-1 text-sm text-ink-muted">
                  <p className="font-semibold text-ink">
                    {data.month.converted} of {data.month.enquiries} enquiries became appointments ({Math.round((100 * data.month.converted) / data.month.enquiries)}%)
                  </p>
                  <p>
                    No-shows {data.month.no_shows} · Declined {data.month.declined} · Cancelled {data.month.cancelled}
                  </p>
                  {data.top_services.length > 0 && (
                    <p>Most asked for: {data.top_services.map((s) => `${s.label} ${s.enquiries}`).join(" · ")}</p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-ink-muted">
                  No enquiries this month yet. Parents find you in Find care. Complete your listing to stand out.
                </p>
              )}
            </Section>

            <Section title="Upcoming">
              <ChipGroup label="Upcoming appointments" options={UPCOMING} value={range} onChange={setRange} />
              <RowList
                rows={data.upcoming.filter((r) => daysUntil((r.appointment_on ?? "").slice(0, 10)) <= Number(range))}
                empty={range === "1" ? "No appointments tomorrow." : `No appointments in the next ${range} days.`}
                detail={(r) => formatDateTime(r.appointment_on)}
              />
            </Section>

            <Section title="Your listing" aside={<AsideLink to="/business/listing">Edit listing</AsideLink>}>
              <Card>
                <p>Listing live · {business.accepting_enquiries ? "accepting enquiries" : "not accepting new enquiries"}</p>
                {todo.length > 0 && <p className="mt-1 text-sm text-ink-muted">To do: {todo.join(" · ")}</p>}
              </Card>
            </Section>
          </>
        )}
      </PageBody>
    </>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const AsideLink = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="text-sm font-semibold text-brand-text">
    {children} ›
  </Link>
);

/** Three numbers: on phones the first, most important one is full width with the other two below it. */
const StatGrid = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>:first-child]:col-span-2 sm:[&>:first-child]:col-span-1">{children}</div>
);

/** Enquiries as links into the Inbox: "<detail>  Pet (breed) · service · parent ›". */
function RowList({ title, rows, empty, detail }: { title?: string; rows: ReportRow[]; empty?: string; detail: (r: ReportRow) => string }) {
  if (!rows.length && !empty) return null;
  return (
    <div>
      {title && <h3 className="mb-2 text-sm font-semibold text-ink-muted">{title}</h3>}
      {rows.length ? (
        <ul className="space-y-2" aria-label={title}>
          {rows.map((r) => (
            <li key={r.name}>
              <Link to={inboxLink(r)} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-card px-4 py-3 transition hover:border-brand">
                <span>
                  <span className="block text-sm text-ink-muted">{detail(r)}</span>
                  <span className="block font-semibold">
                    {r.pet_name}
                    {r.breed && ` (${r.breed})`} · {r.service ?? "Enquiry"} · {r.parent_name}
                  </span>
                </span>
                <Icon name="chevron" className="h-4 w-4 shrink-0 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">{empty}</p>
      )}
    </div>
  );
}
