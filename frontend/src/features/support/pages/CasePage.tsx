import { Link, useParams } from "react-router-dom";
import { PageBody, PageError, TopBar } from "@/components/AppShell";
import { Card, Loading, StatusPill } from "@/components/ui";
import { CLOSED_STATUSES, messageText, useCase } from "@/features/support/api";
import { formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** One support request or listing report: what the user wrote, when, and where it stands. */
export default function CasePage() {
  const { case: name } = useParams();
  usePageTitle(name ?? "Support request");
  const { data: c, error } = useCase(name);

  if (error) return <PageError title="Support request" back="/help" error={error} />;
  if (!c) return <Loading />;
  const closed = CLOSED_STATUSES.includes(c.status);
  return (
    <>
      <TopBar title="Support request" subtitle={c.name} back="/help" action={<StatusPill status={c.status} />} />
      <PageBody>
        <Card>
          <h2 className="text-lg font-semibold">{c.subject}</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {c.issue_type} · sent {formatDateTime(c.creation)}
          </p>
          <p className="mt-4 whitespace-pre-line">{messageText(c.description)}</p>
        </Card>
        <p className="text-sm text-ink-muted">
          {closed ? (
            <>
              This request is {c.status.toLowerCase()}. Still need help?{" "}
              <Link to="/help" className="font-semibold text-brand-text">
                Send a new request
              </Link>
              .
            </>
          ) : (
            "We usually reply within 2 working days, and we'll let you know here."
          )}
        </p>
      </PageBody>
    </>
  );
}
