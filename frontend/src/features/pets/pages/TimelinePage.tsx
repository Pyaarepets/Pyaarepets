import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { Disclaimer } from "@/components/Disclaimer";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { ButtonLink, EmptyState, Loading, Tabs } from "@/components/ui";
import { RECORD_TYPES, usePet, useRecords, type RecordType } from "@/features/pets/api";
import { RecordIcon } from "@/features/pets/components/RecordIcon";
import { CONDITION, recordTitle } from "@/features/pets/records";
import { formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

type Filter = "All" | RecordType;
const FILTERS: Filter[] = ["All", ...RECORD_TYPES];

const monthOf = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** Health timeline, newest first, grouped by month, with type filters. */
export default function TimelinePage() {
  usePageTitle("Health timeline");
  const { pet: id = "" } = useParams();
  const [filter, setFilter] = useState<Filter>("All");
  const { data: pet } = usePet(id);
  const { data: records, error } = useRecords(id, filter === "All" ? undefined : filter);
  // Adding from a filtered view starts the form on that record type.
  const addTo = `/pets/${id}/records/new${filter === "All" ? "" : `?type=${encodeURIComponent(filter)}`}`;
  // Month heading on the first record of each month (records are newest first).
  const withHeadings = (records ?? []).map((r, i, all) => {
    const month = monthOf(r.record_date);
    return { record: r, heading: i === 0 || monthOf(all[i - 1].record_date) !== month ? month : null };
  });

  return (
    <>
      <TopBar
        title="Health timeline"
        subtitle={pet ? `${pet.pet_name} · newest first` : undefined}
        back={`/pets/${id}`}
        action={
          <ButtonLink to={addTo} className="h-10 px-4 text-sm">
            <Icon name="plus" className="h-4 w-4" /> Add health record
          </ButtonLink>
        }
      />
      <PageBody>
        <Tabs label="Record type" tabs={FILTERS.map((f) => ({ value: f, label: f }))} value={filter} onChange={setFilter} />
        <Disclaimer />
        <ErrorAlert error={error} />
        {!records && !error && <Loading />}
        {records && !records.length && (
          <EmptyState
            icon="pulse"
            title={filter === "All" ? "No records yet" : `No ${filter.toLowerCase()} records yet`}
            action={
              <Link to={addTo} className="font-semibold text-brand-text">
                Add health record
              </Link>
            }
          />
        )}
        {records && records.length > 0 && (
          <ol className="space-y-3">
            {withHeadings.map(({ record: r, heading }) => {
              return (
                <li key={r.name}>
                  {heading && <h2 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wider text-ink-muted">{heading}</h2>}
                  <article className="flex gap-3 rounded-lg border border-line bg-card p-4">
                    <RecordIcon type={r.record_type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold">{recordTitle(r)}</h3>
                        <span className="shrink-0 text-sm text-ink-muted">{formatDate(r.record_date, { year: undefined })}</span>
                      </div>
                      <p className="text-sm text-ink-muted">
                        {r.record_type === CONDITION
                          ? `Diagnosed ${formatDate(r.record_date)} · ${r.condition_status}`
                          : [r.record_type, r.clinic_or_vet].filter(Boolean).join(" · ")}
                      </p>
                      {r.next_due_date && (
                        <p className="mt-2 text-sm font-medium text-accent-text">Next due {formatDate(r.next_due_date)}</p>
                      )}
                      {r.attachment && (
                        <a
                          href={r.attachment}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text"
                        >
                          <Icon name="file" className="h-4 w-4" /> View attachment
                        </a>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </PageBody>
    </>
  );
}
