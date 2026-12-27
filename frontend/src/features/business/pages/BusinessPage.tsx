import { PageBody, PageError, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, Loading, StatusPill } from "@/components/ui";
import {
  EDITABLE,
  categoryNames,
  missingEvidence,
  useBusiness,
  useSubmitApplication,
  type Business,
} from "@/features/business/api";
import { BranchSwitcher } from "@/features/business/components/BranchSwitcher";
import { useBranch } from "@/features/business/useBranch";
import { BusinessForm } from "@/features/business/components/BusinessForm";
import { Dashboard } from "@/features/business/components/Dashboard";
import { EvidenceChecklist } from "@/features/business/components/EvidenceChecklist";
import { StatusHistory } from "@/features/business/components/StatusHistory";
import { formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** Start an application, complete it and follow verification; once approved, the dashboard. */
export default function BusinessPage() {
  usePageTitle("Your business");
  const { account, id } = useBranch();
  const { data: business, error } = useBusiness(id);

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
  return business.status === "Approved" ? <Dashboard key={business.name} business={business} /> : <Application key={business.name} business={business} />;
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
        <BranchSwitcher />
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
