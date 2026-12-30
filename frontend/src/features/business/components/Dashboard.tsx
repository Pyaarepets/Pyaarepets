import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Card, ChipGroup, Loading } from "@/components/ui";
import { inboxLink, useBusinessDashboard, type Business, type ReportRow } from "@/features/business/api";
import { BranchSwitcher } from "@/features/business/components/BranchSwitcher";
import { ScopeChips, useScope } from "@/features/business/components/ScopeChips";
import { chooseScope, useScopeChoice, type Scope } from "@/features/business/useBranch";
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
  const scope = useScopeChoice();
  const counts = useScope(scope);
  const { data, error } = useBusinessDashboard(counts.business);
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
        <BranchSwitcher />
        {counts.many && <ScopeChips value={scope} onChange={chooseScope} />}
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && (
          <>
            <Section title={counts.many ? `Today · ${counts.label}` : "Today"}>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <Stat label="Appointments" value={data.today.appointments.length} to={`${INBOX}?tab=appointments`} />
                <Stat label="New today" value={data.today.new} to={`${INBOX}?received=today`} />
                <Stat label="Waiting for your reply" value={data.today.waiting.length} to={`${INBOX}?status=Submitted`} />
              </div>
              <RowList scope={scope} title="Today's appointments" rows={data.today.appointments} empty="Nothing today." detail={(r) => formatClock(r.appointment_on ?? "")} />
              {data.today.waiting.length > 0 && <RowList scope={scope} title="Reply soon" rows={data.today.waiting} detail={(r) => `asked ${timeAgo(r.received)}`} />}
            </Section>

            <Section
              title={`This month (${formatMonth(today)})${counts.many ? ` · ${counts.label}` : ""}`}
              aside={
                <Link to="/business/reports" className="text-sm font-semibold text-brand-text">
                  Full report ›
                </Link>
              }
            >
              <p className="-mt-2 text-sm text-ink-muted">vs {lastMonth}</p>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
              </div>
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
              <RowList scope={scope}
                rows={data.upcoming.filter((r) => daysUntil((r.appointment_on ?? "").slice(0, 10)) <= Number(range))}
                empty={range === "1" ? "No appointments tomorrow." : `No appointments in the next ${range} days.`}
                detail={(r) => formatDateTime(r.appointment_on)}
              />
            </Section>

            <Section title="Your listing">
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

/** Enquiries as links into the Inbox: "<detail>  Pet (breed) · service · parent ›". */
function RowList({ title, rows, empty, detail, scope }: { title?: string; rows: ReportRow[]; empty?: string; detail: (r: ReportRow) => string; scope?: Scope }) {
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
                    {scope === "all" && r.branch && `${r.branch}: `}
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
