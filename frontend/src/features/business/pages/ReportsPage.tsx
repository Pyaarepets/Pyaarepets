import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, Card, ChipGroup, EmptyState, Loading, SelectField, StatusPill, TextField } from "@/components/ui";
import { STATUS_LABELS, inboxLink, useBusiness, useBusinessReport, type Breakdown, type ReportFilters } from "@/features/business/api";
import { BranchSwitcher } from "@/features/business/components/BranchSwitcher";
import { ScopeChips, useScope } from "@/features/business/components/ScopeChips";
import { chooseScope, useBranch, useScopeChoice } from "@/features/business/useBranch";
import { Stat } from "@/features/business/components/Stat";
import { PRESETS, downloadText, presetRange, toCsv, type Preset } from "@/features/business/report";
import type { EnquiryStatus } from "@/features/care/api";
import { formatDate, formatDateTime, formatMonth } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const PAGE = 50;
const NO_FILTERS = { status: "", service: "", species: "", breed: "" };
type Narrow = typeof NO_FILTERS;

/** A business's report: pick a period and filters; totals, by month, service and breed, and every enquiry. */
export default function ReportsPage() {
  usePageTitle("Reports");
  const { id } = useBranch();
  const { data: business } = useBusiness(id);
  const scope = useScopeChoice();
  const counts = useScope(scope);
  const [preset, setPreset] = useState<Preset>("this_month");
  const [custom, setCustom] = useState(presetRange("this_month"));
  const [narrow, setNarrow] = useState<Narrow>(NO_FILTERS);
  const [shown, setShown] = useState(PAGE);

  const period = preset === "custom" ? custom : presetRange(preset);
  const badPeriod = !period.from_date || !period.to_date || period.from_date > period.to_date;
  const filters: ReportFilters = { ...period, ...Object.fromEntries(Object.entries(narrow).filter(([, v]) => v)), ...(counts.business && { business: counts.business }) };
  const { data, error, isLoading } = useBusinessReport(filters, !badPeriod);
  const set = (key: keyof Narrow, value: string) => {
    setNarrow((n) => ({ ...n, [key]: value }));
    setShown(PAGE);
  };
  const filtered = Object.values(narrow).some(Boolean);
  const s = data?.summary;

  return (
    <>
      <TopBar title="Reports" subtitle={business?.business_name} />
      <PageBody>
        <BranchSwitcher />
        {counts.many && <ScopeChips value={scope} onChange={chooseScope} />}
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">Filters</h2>
          <ChipGroup label="Period" options={PRESETS} value={preset} onChange={(p) => (setPreset(p), setShown(PAGE))} />
          {preset === "custom" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="From" type="date" value={custom.from_date} onChange={(e) => setCustom((c) => ({ ...c, from_date: e.target.value }))} />
              <TextField label="To" type="date" value={custom.to_date} onChange={(e) => setCustom((c) => ({ ...c, to_date: e.target.value }))} />
            </div>
          )}
          {badPeriod && <p className="text-sm text-danger">The start date must be on or before the end date.</p>}
          <div className="grid gap-3 sm:grid-cols-4">
            <SelectField
              label="Status"
              placeholder="All"
              value={narrow.status}
              onChange={(e) => set("status", e.target.value)}
              options={(data?.options.status ?? []).map((v) => ({ value: v, label: STATUS_LABELS[v as EnquiryStatus] ?? v }))}
            />
            <SelectField label="Service" placeholder="All" value={narrow.service} onChange={(e) => set("service", e.target.value)} options={data?.options.service ?? []} />
            <SelectField label="Species" placeholder="All" value={narrow.species} onChange={(e) => set("species", e.target.value)} options={data?.options.species ?? []} />
            <SelectField label="Breed" placeholder="All" value={narrow.breed} onChange={(e) => set("breed", e.target.value)} options={data?.options.breed ?? []} />
          </div>
          {filtered && (
            <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setNarrow(NO_FILTERS)}>
              Clear filters
            </Button>
          )}
        </Card>

        <ErrorAlert error={error} />
        {!badPeriod && isLoading && !data && <Loading />}
        {data && s && !badPeriod && (
          <>
            {!data.rows.length ? (
              <EmptyState
                icon="search"
                title="No enquiries match these filters"
                action={
                  filtered ? (
                    <Button variant="secondary" onClick={() => setNarrow(NO_FILTERS)}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <Block title={counts.many ? `Summary · ${counts.label}` : "Summary"}>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Stat label="Enquiries" value={s.enquiries} />
                    <Stat label="Appointments" value={s.appointments} />
                    <Stat label="Completed" value={s.completed} />
                    <Stat label="Didn't turn up" value={s.no_shows} />
                    <Stat label="Declined" value={s.declined} />
                    <Stat label="Cancelled" value={s.cancelled} />
                    <Stat label="Conversion" value={s.enquiries ? `${Math.round((100 * s.converted) / s.enquiries)}%` : "–"} />
                  </div>
                  {s.enquiries > 0 && (
                    <p className="text-sm text-ink-muted">
                      {s.converted} of {s.enquiries} enquiries became appointments.
                    </p>
                  )}
                </Block>

                {counts.many && scope === "all" && (
                  <Block title="By branch">
                    <BreakdownTable label="Branch" rows={data.by_branch ?? []} />
                  </Block>
                )}

                <Block title="By month">
                  <Table
                    head={["Month", "Enquiries", "Appointments", "Completed", "Didn't turn up"]}
                    rows={data.by_month.map((m) => [formatMonth(m.month, true), m.enquiries, m.appointments, m.completed, m.no_shows])}
                  />
                </Block>

                <div className="grid gap-6 lg:grid-cols-2">
                  <Block title="By service">
                    <BreakdownTable label="Service" rows={data.by_service} />
                  </Block>
                  <Block title="By breed">
                    <BreakdownTable label="Breed (species)" rows={data.by_breed} />
                  </Block>
                </div>

                <Block
                  title="All enquiries"
                  aside={
                    <Button variant="secondary" className="h-9 px-3 text-sm" onClick={() => downloadText(`enquiries-${period.from_date}-to-${period.to_date}.csv`, toCsv(data.rows))}>
                      Download CSV
                    </Button>
                  }
                >
                  <Table
                    head={["Received", "Parent", "Pet", "Breed", "Service", "Status", "Appointment"]}
                    rows={data.rows.slice(0, shown).map((r) => [
                      <Link key="d" to={inboxLink(r)} className="font-semibold text-brand-text">
                        {formatDate(r.received)}
                      </Link>,
                      r.parent_name,
                      r.pet_name,
                      r.breed ?? "Not given",
                      r.service ?? "Not given",
                      <StatusPill key="s" status={r.status} label={STATUS_LABELS[r.status]} />,
                      r.appointment_on ? formatDateTime(r.appointment_on) : "–",
                    ])}
                  />
                  {data.rows.length > shown && (
                    <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                      Show more
                    </Button>
                  )}
                </Block>
              </>
            )}
          </>
        )}
      </PageBody>
    </>
  );
}

function Block({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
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

function BreakdownTable({ label, rows }: { label: string; rows: Breakdown[] }) {
  return <Table head={[label, "Enquiries", "Appointments"]} rows={rows.map((r) => [r.label, r.enquiries, r.appointments])} />;
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-sunken text-ink-muted">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-t border-line">
              {cells.map((c, j) => (
                <td key={j} className="whitespace-nowrap px-3 py-2">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
