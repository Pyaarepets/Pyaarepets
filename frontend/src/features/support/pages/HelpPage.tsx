import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card, SelectField, StatusPill, TextAreaField, TextField } from "@/components/ui";
import { SUPPORT_TOPICS, useCreateCase, useMyCases } from "@/features/support/api";
import { formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const FAQ: [string, string][] = [
  [
    'What does "Verified" mean?',
    "Our team reviewed the documents listed on the badge for that business on the date shown. It isn't a guarantee of outcomes or conduct. You can report a listing any time.",
  ],
  [
    "Who can see my pet's health records?",
    "Only you. You can share chosen fields through a passport link or with a business for one enquiry, and turn sharing off at any time.",
  ],
  ["How do I delete my account?", "Contact us below with the topic “Account & Privacy” and we'll take care of it."],
  ["A business isn't replying", "Most reply within 24 hours. If not, contact us below and we'll follow up."],
];

/** Help & support: FAQ, contact form (creates a support case) and the user's cases. */
export default function HelpPage() {
  usePageTitle("Help & support");
  const cases = useMyCases();
  const create = useCreateCase();
  const [topic, setTopic] = useState(SUPPORT_TOPICS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (subject.trim().length < 3) found.subject = "Add a subject (3 to 140 characters)";
    if (message.trim().length < 10) found.message = "Tell us what happened (at least 10 characters)";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const c = await create.call({ topic, subject: subject.trim(), message: message.trim() });
      setSent(c.name);
      setSubject("");
      setMessage("");
      void cases.mutate();
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <>
      <TopBar title="Help & support" subtitle="We reply within 2 working days" back="/account" />
      <PageBody>
        <section>
          <h2 className="mb-3 text-lg font-semibold">Common questions</h2>
          <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-4 py-3">
                <summary className="cursor-pointer font-semibold">{q}</summary>
                <p className="mt-2 text-sm text-ink-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
        <Card>
          <form noValidate onSubmit={submit} className="space-y-4">
            <h2 className="text-lg font-semibold">Contact support</h2>
            {sent && (
              <Alert tone="success">
                <strong>Request sent.</strong> Your case number is{" "}
                <Link to={`/help/cases/${sent}`} className="font-semibold underline">
                  {sent}
                </Link>
                . We usually reply within 2 working days, and we'll let you know here.
              </Alert>
            )}
            <SelectField label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} options={SUPPORT_TOPICS} />
            <TextField label="Subject" value={subject} maxLength={140} onChange={(e) => setSubject(e.target.value)} error={errors.subject} />
            <TextAreaField label="Message" value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} error={errors.message} />
            <ErrorAlert error={create.error} />
            <Button type="submit" loading={create.loading}>
              Send
            </Button>
          </form>
        </Card>
        <section>
          <h2 className="mb-3 text-lg font-semibold">My cases</h2>
          <ErrorAlert error={cases.error} />
          {cases.data && !cases.data.length && <p className="text-sm text-ink-muted">No cases yet.</p>}
          <ul className="space-y-2">
            {cases.data?.map((c) => (
              <li key={c.name}>
                <Link
                  to={`/help/cases/${c.name}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-card px-4 py-3 hover:bg-sunken"
                >
                  <span>
                    <span className="block font-semibold">
                      {c.name} · {c.subject}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {c.issue_type} · opened {formatDate(c.opening_date)}
                    </span>
                  </span>
                  <StatusPill status={c.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </PageBody>
    </>
  );
}
