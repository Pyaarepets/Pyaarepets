import { Link } from "react-router-dom";
import { PageBody, PageError, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, Loading, StatusPill } from "@/components/ui";
import {
  EDITABLE,
  categoryNames,
  missingEvidence,
  useBusiness,
  useBusinessEnquiries,
  useSubmitApplication,
  type Business,
} from "@/features/business/api";
import { BusinessForm } from "@/features/business/components/BusinessForm";
import { EvidenceChecklist } from "@/features/business/components/EvidenceChecklist";
import { StatusHistory } from "@/features/business/components/StatusHistory";
import { VerifiedBadge } from "@/features/care/components/VerifiedBadge";
import { useAccount } from "@/features/profile/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** Start an application, complete it and follow verification; once approved, the dashboard. */
export default function BusinessPage() {
  usePageTitle("Your business");
  const { data: account } = useAccount();
  const { data: business, error } = useBusiness(account?.business);

  if (error) return <PageError title="Pet-care businesses" back="/account" error={error} />;
  if (!account) return <Loading />;
  if (!account.is_provider) {
    return (
      <>
        <TopBar title="Pet-care businesses" back="/account" />
        <PageBody>
          <Alert tone="info">
            This is a Pet Parent account, so it can't list a business. To list one, sign up again with a different
            email and choose "Pet-care business".
          </Alert>
        </PageBody>
      </>
    );
  }
  if (!account.business) {
    return (
      <>
        <TopBar title="List your business" subtitle="Free pilot listing, an enquiry inbox and a verified badge" />
        <PageBody>
          <Card>
            <BusinessForm business={null} />
          </Card>
        </PageBody>
      </>
    );
  }
  if (!business) return <Loading />;
  return business.status === "Approved" ? <Dashboard business={business} /> : <Application business={business} />;
}

const STATUS_MESSAGES: Partial<Record<Business["status"], [string, "info" | "error"]>> = {
  "More Info Needed": ["We need one more thing.", "info"],
  Rejected: ["Your application wasn't approved.", "error"],
  Suspended: ["Your listing is suspended.", "error"],
};

function Application({ business }: { business: Business }) {
  const submit = useSubmitApplication();
  const missing = missingEvidence(business);
  const message = STATUS_MESSAGES[business.status];

  return (
    <>
      <TopBar title="Application" subtitle={`${business.business_name} · ${categoryNames(business).join(", ")}`} action={<StatusPill status={business.status} />} />
      <PageBody>
        {message && (
          <Alert tone={message[1]}>
            <strong>{message[0]}</strong> {business.decision_note}
          </Alert>
        )}
        {["Submitted", "Under Review"].includes(business.status) && (
          <Alert tone="info">
            Submitted {formatDate(business.submitted_on)}. Typical review time: 3 working days. You can't publish or receive enquiries
            until approved.
          </Alert>
        )}
        <section>
          <h2 className="mb-1 text-lg font-semibold">Documents to upload</h2>
          <p className="mb-3 text-sm text-ink-muted">We check these to show what "Verified" means on your listing.</p>
          <EvidenceChecklist business={business} />
        </section>
        {EDITABLE.includes(business.status) && (
          <Card>
            <ErrorAlert error={submit.error} />
            <Button full disabled={missing.length > 0} loading={submit.loading} onClick={() => submit.call({ name: business.name }).catch(() => undefined)}>
              Submit for review
            </Button>
            <p className="mt-2 text-sm text-ink-muted">
              {missing.length ? `Upload these first: ${missing.join(", ")}.` : "Everything required is uploaded."}
            </p>
          </Card>
        )}
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Business details</h2>
          <BusinessForm business={business} />
        </Card>
        {business.verification_history.length > 0 && (
          <Card>
            <h2 className="mb-3 text-lg font-semibold">History</h2>
            <StatusHistory history={business.verification_history} />
          </Card>
        )}
      </PageBody>
    </>
  );
}

function Dashboard({ business }: { business: Business }) {
  const { data: enquiries } = useBusinessEnquiries();
  const count = (status: string) => enquiries?.filter((e) => e.status === status).length ?? 0;
  const upcoming = (enquiries ?? [])
    .filter((e) => e.status === "Confirmed" || e.status === "Appointment Proposed")
    .sort((a, b) => (a.appointment_on ?? "").localeCompare(b.appointment_on ?? ""));
  const todo = [
    !business.description && "Add a description",
    !business.rates.length && "Add a rate card",
    !business.hours.length && "Add opening hours",
  ].filter(Boolean);

  return (
    <>
      <TopBar title="Dashboard" subtitle={`${business.business_name} · ${business.area}`} />
      <PageBody>
        <Card>
          <VerifiedBadge scope={business.verified_scope} />
          <p className="mt-2 text-sm text-ink-muted">
            Listing live
            {!business.accepting_enquiries && " · not accepting new enquiries"}
          </p>
        </Card>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="New enquiries" value={count("Submitted")} />
          <Stat label="Awaiting parent" value={count("Appointment Proposed")} />
          <Stat label="Confirmed" value={count("Confirmed")} />
        </div>
        {todo.length > 0 && (
          <Card>
            <h2 className="font-semibold">Complete your listing</h2>
            <p className="mt-1 text-sm text-ink-muted">{todo.join(" · ")}</p>
            <Link to="/business/listing" className="mt-3 inline-block font-semibold text-brand-text">
              Edit business details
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
                      {e.pet_name} · {e.service ?? "Enquiry"}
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
