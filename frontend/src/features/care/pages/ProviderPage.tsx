import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Alert, Button, Card, Loading, Note, SelectField, Switch, TextAreaField, TextField } from "@/components/ui";
import {
  ENQUIRY_SHARE_FIELDS,
  REPORT_REASONS,
  useProvider,
  useEnquiryActions,
  useReportListing,
  type Listing,
} from "@/features/care/api";
import { RateCard } from "@/features/care/components/RateCard";
import { VerifiedBadge } from "@/features/care/components/VerifiedBadge";
import { usePets } from "@/features/pets/api";
import { formatPrice, formatTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import { formatMobileForDisplay } from "@/lib/validation";

/** Provider details, enquiry form (field-level sharing) and "Report this listing". */
export default function ProviderPage() {
  const { provider: id } = useParams();
  const { data: p, error } = useProvider(id);
  const [panel, setPanel] = useState<"none" | "enquiry" | "report">("none");
  usePageTitle(p?.business_name ?? "Provider");

  if (error) return <ErrorAlert error={error} />;
  if (!p) return <Loading />;
  return (
    <>
      <TopBar title={p.business_name} subtitle={`${p.area}, Surat · ${p.category}`} back="/care" />
      <PageBody>
        <Card>
          <VerifiedBadge reviewedOn={p.verified_on} scope={p.verified_scope} />
          <p className="mt-2 text-xs text-ink-muted">
            Verified means our team reviewed the documents above on that date. It isn't a guarantee of outcomes or conduct.
          </p>
          {p.description && <p className="mt-4">{p.description}</p>}
        </Card>

        {p.services.length > 0 && (
          <Card>
            <h2 className="text-lg font-semibold">Services</h2>
            <ul className="mt-2 divide-y divide-line">
              {p.services.map((s) => (
                <li key={s.service} className="flex justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-medium">{s.service}</span>
                    {s.duration && <span className="block text-sm text-ink-muted">{s.duration}</span>}
                  </span>
                  <span className="font-semibold">{formatPrice(s.price_from, s.price_to)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-muted">Prices are indicative. Confirm with the provider.</p>
          </Card>
        )}

        {p.rates.length > 0 && (
          <Card>
            <h2 className="mb-2 text-lg font-semibold">Rate card</h2>
            <RateCard rates={p.rates} />
          </Card>
        )}

        <Card>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
            {p.hours.map((h) => (
              <div key={h.day} className="contents">
                <dt className="text-ink-muted">{h.day}</dt>
                <dd>{h.is_closed ? "Closed" : `${formatTime(h.opens_at)} – ${formatTime(h.closes_at)}`}</dd>
              </div>
            ))}
            {p.areas_served && (
              <>
                <dt className="text-ink-muted">Serves</dt>
                <dd>{p.areas_served}</dd>
              </>
            )}
            <dt className="text-ink-muted">Phone</dt>
            <dd>
              <a href={`tel:${p.phone}`}>{formatMobileForDisplay(p.phone)}</a>
            </dd>
          </dl>
        </Card>

        {panel === "enquiry" && <EnquiryForm provider={p} onClose={() => setPanel("none")} />}
        {panel === "report" && <ReportForm provider={p} onClose={() => setPanel("none")} />}
        {panel === "none" && (
          <div className="flex flex-wrap gap-3">
            <Button className="flex-1" disabled={!p.accepting_enquiries} onClick={() => setPanel("enquiry")}>
              <Icon name="chat" className="h-4 w-4" /> Send enquiry
            </Button>
            <Button variant="secondary" onClick={() => setPanel("report")}>
              Report this listing
            </Button>
            {!p.accepting_enquiries && <p className="w-full text-sm text-ink-muted">Not taking new enquiries right now.</p>}
          </div>
        )}
      </PageBody>
    </>
  );
}

function EnquiryForm({ provider, onClose }: { provider: Listing; onClose: () => void }) {
  const { data: pets } = usePets();
  const { create, loading, error } = useEnquiryActions();
  const [pet, setPet] = useState("");
  const [service, setService] = useState(provider.services[0]?.service ?? "");
  const [message, setMessage] = useState("");
  const [when, setWhen] = useState("");
  const [sharing, setSharing] = useState<Record<string, boolean>>({ share_age: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const petId = pet || pets?.[0]?.name || "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!petId) found.pet = "Add a pet first";
    if (message.trim().length < 5) found.message = "Write a short message to the provider.";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await create({
        service_provider: provider.name,
        pet: petId,
        service: service || null,
        message: message.trim(),
        preferred_time: when.trim() || null,
        ...Object.fromEntries(ENQUIRY_SHARE_FIELDS.map((f) => [f.field, sharing[f.field] ? 1 : 0])),
      });
      setSent(true);
    } catch {
      // shown by ErrorAlert
    }
  }

  if (sent) {
    return (
      <Alert tone="success">
        Enquiry sent to {provider.business_name}. You'll get a notification when they reply.{" "}
        <Link to="/enquiries" className="font-semibold underline">
          See your enquiries
        </Link>
      </Alert>
    );
  }
  return (
    <Card>
      <form noValidate onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-semibold">Send an enquiry</h2>
        <SelectField
          label="Pet"
          value={petId}
          onChange={(e) => setPet(e.target.value)}
          options={(pets ?? []).map((x) => ({ value: x.name, label: x.pet_name }))}
          error={errors.pet}
        />
        {provider.services.length > 0 && (
          <SelectField
            label="Service"
            value={service}
            onChange={(e) => setService(e.target.value)}
            options={provider.services.map((s) => s.service)}
          />
        )}
        <TextAreaField label="Message" value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} error={errors.message} />
        <TextField label="Preferred time (optional)" value={when} maxLength={100} onChange={(e) => setWhen(e.target.value)} placeholder="e.g. Saturday morning" />
        <fieldset>
          <legend className="text-sm font-medium">Share with this provider</legend>
          <p className="text-sm text-ink-muted">Pet name, species and breed are always shared.</p>
          <div className="divide-y divide-line">
            {ENQUIRY_SHARE_FIELDS.map((f) => (
              <Switch key={f.field} label={f.label} checked={!!sharing[f.field]} onChange={(v) => setSharing((s) => ({ ...s, [f.field]: v }))} />
            ))}
          </div>
        </fieldset>
        <ErrorAlert error={error} />
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" loading={loading}>
            Send enquiry
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ReportForm({ provider, onClose }: { provider: Listing; onClose: () => void }) {
  const report = useReportListing();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (details.trim().length < 10) return setError("Tell us what happened (at least 10 characters).");
    try {
      await report.call({ service_provider: provider.name, reason, details: details.trim() });
      setDone(true);
    } catch {
      // shown by ErrorAlert
    }
  }

  if (done) return <Alert tone="success">Thanks. Our team will review this listing. You can follow it in Help & support.</Alert>;
  return (
    <Card>
      <form noValidate onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-semibold">Report this listing</h2>
        <SelectField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} options={REPORT_REASONS} />
        <TextAreaField label="What happened?" value={details} onChange={(e) => (setDetails(e.target.value), setError(""))} error={error} />
        <Note>Don't include passwords or card numbers.</Note>
        <ErrorAlert error={report.error} />
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" loading={report.loading}>
            Send report
          </Button>
        </div>
      </form>
    </Card>
  );
}
