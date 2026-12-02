import { useState } from "react";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Alert, Button, Card, Loading } from "@/components/ui";
import {
  useMyBusiness,
  useSaveHours,
  useSaveServices,
  type Business,
  type HoursRow,
  type ServiceRow,
} from "@/features/business/api";
import { BusinessForm } from "@/features/business/components/BusinessForm";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const INPUT = "h-10 w-full rounded-lg border border-line bg-card px-2.5 text-sm";

/** PR-02 business profile, PR-07 services and prices, PR-08 opening hours. */
export default function ListingPage() {
  const { data: business, error, mutate } = useMyBusiness();
  const update = (b: Business) => void mutate({ message: b }, { revalidate: false });
  if (error) return <ErrorAlert error={error} />;
  if (!business) return <Loading />;
  return (
    <>
      <TopBar title="Listing" subtitle="What parents see on your listing" back="/business" />
      <PageBody>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Business profile</h2>
          <BusinessForm business={business} onSaved={update} />
        </Card>
        <ServicesEditor business={business} onSaved={update} />
        <HoursEditor business={business} onSaved={update} />
      </PageBody>
    </>
  );
}

function ServicesEditor({ business, onSaved }: { business: Business; onSaved: (b: Business) => void }) {
  const save = useSaveServices();
  const [rows, setRows] = useState<ServiceRow[]>(business.services);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const edit = (i: number, patch: Partial<ServiceRow>) => {
    setSaved(false);
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  };

  async function submit() {
    const bad = rows.find((r) => !r.service_name.trim() || !(r.price_from >= 0) || (r.price_to != null && r.price_to < r.price_from));
    if (bad) return setError("Each service needs a name and a valid price range.");
    setError("");
    try {
      onSaved(await save.call({ services: rows }));
      setSaved(true);
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Services and prices</h2>
      <p className="text-sm text-ink-muted">Indicative prices help parents decide.</p>
      <div className="mt-3 space-y-3">
        {rows.map((row, i) => (
          <fieldset key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            <legend className="sr-only">Service {i + 1}</legend>
            <input aria-label="Service" className={`${INPUT} col-span-2 sm:col-span-1`} placeholder="Service" value={row.service_name} onChange={(e) => edit(i, { service_name: e.target.value })} />
            <input aria-label="Duration" className={INPUT} placeholder="e.g. 45 min" value={row.duration ?? ""} onChange={(e) => edit(i, { duration: e.target.value || null })} />
            <input aria-label="Price from" className={INPUT} type="number" min={0} placeholder="From ₹" value={row.price_from} onChange={(e) => edit(i, { price_from: Number(e.target.value) })} />
            <input aria-label="Price to" className={INPUT} type="number" min={0} placeholder="To ₹" value={row.price_to ?? ""} onChange={(e) => edit(i, { price_to: e.target.value ? Number(e.target.value) : null })} />
            <Button variant="ghost" className="h-10 px-3" aria-label={`Remove service ${i + 1}`} onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>
              <Icon name="trash" className="h-4 w-4" />
            </Button>
          </fieldset>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {saved && <Alert tone="success">Services saved.</Alert>}
      <ErrorAlert error={save.error} />
      <div className="mt-3 flex gap-3">
        <Button variant="secondary" onClick={() => setRows((r) => [...r, { service_name: "", duration: null, price_from: 0, price_to: null }])}>
          <Icon name="plus" className="h-4 w-4" /> Add service
        </Button>
        <Button loading={save.loading} onClick={submit}>
          Save services
        </Button>
      </div>
    </Card>
  );
}

function HoursEditor({ business, onSaved }: { business: Business; onSaved: (b: Business) => void }) {
  const save = useSaveHours();
  const initial = DAYS.map(
    (day) => business.hours.find((h) => h.day === day) ?? { day, opens_at: "10:00:00", closes_at: "20:00:00", is_closed: 0 as const },
  );
  const [rows, setRows] = useState<HoursRow[]>(initial);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const edit = (i: number, patch: Partial<HoursRow>) => {
    setSaved(false);
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  };

  async function submit() {
    const bad = rows.find((r) => !r.is_closed && (!r.opens_at || !r.closes_at || r.closes_at <= r.opens_at));
    if (bad) return setError(`${bad.day}: closing time must be after opening time.`);
    setError("");
    try {
      onSaved(await save.call({ hours: rows }));
      setSaved(true);
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Opening hours</h2>
      <div className="mt-3 space-y-2">
        {rows.map((row, i) => (
          <div key={row.day} className="grid grid-cols-[6.5rem_1fr_1fr_auto] items-center gap-2">
            <span className="text-sm font-medium">{row.day}</span>
            <input aria-label={`${row.day} opens`} type="time" className={INPUT} disabled={!!row.is_closed} value={(row.opens_at ?? "").slice(0, 5)} onChange={(e) => edit(i, { opens_at: `${e.target.value}:00` })} />
            <input aria-label={`${row.day} closes`} type="time" className={INPUT} disabled={!!row.is_closed} value={(row.closes_at ?? "").slice(0, 5)} onChange={(e) => edit(i, { closes_at: `${e.target.value}:00` })} />
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" className="accent-brand" checked={!!row.is_closed} onChange={(e) => edit(i, { is_closed: e.target.checked ? 1 : 0 })} /> Closed
            </label>
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {saved && <Alert tone="success">Hours saved.</Alert>}
      <ErrorAlert error={save.error} />
      <Button className="mt-3" loading={save.loading} onClick={submit}>
        Save hours
      </Button>
    </Card>
  );
}
