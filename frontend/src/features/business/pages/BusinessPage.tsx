import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, Loading, StatusPill } from "@/components/ui";
import {
  useBusinessEnquiries,
  useMyBusiness,
  useSubmitApplication,
  type Business,
} from "@/features/business/api";
import { BusinessForm } from "@/features/business/components/BusinessForm";
import { EvidenceChecklist } from "@/features/business/components/EvidenceChecklist";
import { StatusHistory } from "@/features/business/components/StatusHistory";
import { VerifiedBadge } from "@/features/care/components/VerifiedBadge";
import { formatDate, formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/**
 * /business: start an application (PR-01), complete and submit it (PR-03/04), follow verification
 * (PR-05), and once approved the dashboard (PR-06).
 */
export default function BusinessPage() {
  usePageTitle("Your business");
  const { data: business, error, mutate } = useMyBusiness();
  const update = (b: Business) => void mutate({ message: b }, { revalidate: false });

  if (error) return <ErrorAlert error={error} />;
  if (business === undefined) return <Loading />;
  if (business === null) {
    return (
      <>
        <TopBar title="List your business" subtitle="Free pilot listing, an enquiry inbox and a verified badge" />
        <PageBody>
          <Card>
            <BusinessForm business={null} onSaved={update} />
          </Card>
        </PageBody>
      </>
    );
  }
  return business.status === "Approved" ? <Dashboard business={business} /> : <Application business={business} onChange={update} />;
}

function Application({ business, onChange }: { business: Business; onChange: (b: Business) => void }) {
  const submit = useSubmitApplication();
  const editable = ["Draft", "More Info Needed"].includes(business.status);
  return (
    <>
      <TopBar title="Application" subtitle={`${business.business_name} · ${business.category}`} action={<StatusPill status={business.status} />} />
      <PageBody>
        {business.status === "More Info Needed" && (
          <Alert tone="info">
            <strong>We need one more thing.</strong> {business.decision_note}
          </Alert>
        )}
        {business.status === "Rejected" && (
          <Alert>
            <strong>Your application wasn't approved.</strong> {business.decision_note}
          </Alert>
        )}
        {business.status === "Suspended" && (
          <Alert>
            <strong>Your listing is suspended.</strong> {business.decision_note}
          </Alert>
        )}
        {["Submitted", "Under Review"].includes(business.status) && (
          <Alert tone="info">
            Submitted {formatDate(business.submitted_on)}. Typical review time: 3 working days. You can't publish or receive
            enquiries until approved.
          </Alert>
        )}
        <section>
          <h2 className="mb-3 text-lg font-semibold">{business.category} checklist</h2>
          <p className="mb-3 text-sm text-ink-muted">We check these to show what "Verified" means on your listing.</p>
          <EvidenceChecklist business={business} onChange={onChange} />
        </section>
        {editable && (
          <Card>
            <ErrorAlert error={submit.error} />
            <Button
              full
              disabled={business.missing_evidence.length > 0}
              loading={submit.loading}
              onClick={async () => {
                try {
                  onChange(await submit.call({}));
                } catch {
                  // shown above
                }
              }}
            >
              Submit for review
            </Button>
            <p className="mt-2 text-sm text-ink-muted">
              {business.missing_evidence.length
                ? `Upload these first: ${business.missing_evidence.join(", ")}.`
                : "Everything required is uploaded."}
            </p>
          </Card>
        )}
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Business details</h2>
          <BusinessForm business={business} onSaved={onChange} />
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">History</h2>
          <StatusHistory history={business.history} />
        </Card>
      </PageBody>
    </>
  );
}

function Dashboard({ business }: { business: Business }) {
  const { data: enquiries } = useBusinessEnquiries();
  const count = (statuses: string[]) => enquiries?.filter((e) => statuses.includes(e.status)).length ?? 0;
  const upcoming = (enquiries ?? [])
    .filter((e) => e.status === "Confirmed" || e.status === "Appointment Proposed")
    .sort((a, b) => (a.appointment_on ?? "").localeCompare(b.appointment_on ?? ""));
  const todo = [
    !business.description && "Add a description",
    !business.services.length && "Add your services and prices",
    !business.hours.length && "Add opening hours",
  ].filter(Boolean);

  return (
    <>
      <TopBar title="Dashboard" subtitle={`${business.business_name} · ${business.area}`} />
      <PageBody>
        <Card>
          <VerifiedBadge reviewedOn={business.verified_on} scope={business.verified_scope} />
          <p className="mt-2 text-sm text-ink-muted">
            Listing live{business.renewal_due_on ? ` · renewal due ${formatDate(business.renewal_due_on)}` : ""}
            {!business.accepting_enquiries && " · not accepting new enquiries"}
          </p>
        </Card>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="New enquiries" value={count(["Submitted"])} />
          <Stat label="Awaiting parent" value={count(["Appointment Proposed"])} />
          <Stat label="Confirmed" value={count(["Confirmed"])} />
        </div>
        {todo.length > 0 && (
          <Card>
            <h2 className="font-semibold">Complete your listing</h2>
            <p className="mt-1 text-sm text-ink-muted">{todo.join(" · ")}</p>
            <Link to="/business/listing" className="mt-3 inline-block font-semibold text-brand-text">
              Edit listing, services and hours
            </Link>
          </Card>
        )}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Upcoming</h2>
            <Link to="/business/enquiries" className="text-sm font-semibold text-brand-text">
              Enquiries
            </Link>
          </div>
          {upcoming.length ? (
            <ul className="space-y-2">
              {upcoming.map((e) => (
                <li key={e.name} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-card px-4 py-3">
                  <span>
                    <span className="block font-semibold">
                      {e.shared.pet_name} · {e.service_name ?? "Enquiry"}
                    </span>
                    <span className="block text-sm text-ink-muted">{formatDateTime(e.appointment_on)}</span>
                  </span>
                  <StatusPill status={e.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No upcoming appointments.</p>
          )}
        </section>
      </PageBody>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line bg-card p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
    </div>
  );
}
