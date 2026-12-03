import { useState } from "react";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, Card, Loading, compactControl } from "@/components/ui";
import { useBusiness, useBusinessActions, useServices, type Business, type ServiceRow } from "@/features/business/api";
import { BusinessForm } from "@/features/business/components/BusinessForm";
import { RowsCard } from "@/features/business/components/RowsEditor";
import { useRows } from "@/features/business/useRows";
import type { HoursRow, RateRow } from "@/features/care/api";
import { useBreeds } from "@/features/pets/api";
import { useAccount } from "@/features/profile/api";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Business details, services and prices, rate card and opening hours. */
export default function ListingPage() {
  const { data: account } = useAccount();
  const { data: business, error } = useBusiness(account?.business);
  if (error) return <ErrorAlert error={error} />;
  if (!business) return <Loading />;
  return (
    <>
      <TopBar title="Listing" subtitle="What parents see on your listing" back="/business" />
      <PageBody>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Business details</h2>
          <BusinessForm business={business} />
        </Card>
        <ServicesEditor business={business} />
        <RatesEditor business={business} />
        <HoursEditor business={business} />
      </PageBody>
    </>
  );
}

/** Save one child table of the business. */
function useSaveTable(business: Business, setSaved: (saved: boolean) => void) {
  const { update, loading, error } = useBusinessActions();
  const save = (table: Partial<Business>) =>
    update(business.name, table).then(
      () => setSaved(true),
      () => undefined,
    );
  return { save, loading, error };
}

function ServicesEditor({ business }: { business: Business }) {
  const { data: catalogue } = useServices(business.category);
  const rows = useRows<ServiceRow>(business.services);
  const { save, loading, error } = useSaveTable(business, rows.setSaved);
  const [problem, setProblem] = useState("");

  function onSave() {
    const bad = rows.rows.find((r) => !r.service || !(r.price_from >= 0) || (r.price_to != null && r.price_to < r.price_from));
    setProblem(bad ? "Each service needs a name and a valid price range." : "");
    if (!bad) void save({ services: rows.rows });
  }

  return (
    <RowsCard
      title="Services"
      hint="Indicative price range for each service."
      problem={problem}
      error={error}
      saved={rows.saved}
      loading={loading}
      onSave={onSave}
      actions={
        <Button variant="secondary" onClick={() => rows.add({ service: "", duration: null, price_from: 0, price_to: null })}>
          <Icon name="plus" className="h-4 w-4" /> Add service
        </Button>
      }
    >
      {rows.rows.map((row, i) => (
        <fieldset key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <legend className="sr-only">Service {i + 1}</legend>
          <select aria-label="Service" className={`${compactControl} col-span-2 sm:col-span-1`} value={row.service} onChange={(e) => rows.edit(i, { service: e.target.value })}>
            <option value="">Choose a service</option>
            {(catalogue ?? []).map((s) => (
              <option key={s.name}>{s.name}</option>
            ))}
          </select>
          <input aria-label="Duration" className={compactControl} placeholder="e.g. 45 min" value={row.duration ?? ""} onChange={(e) => rows.edit(i, { duration: e.target.value || null })} />
          <input aria-label="Price from" className={compactControl} type="number" min={0} value={row.price_from} onChange={(e) => rows.edit(i, { price_from: Number(e.target.value) })} />
          <input aria-label="Price to" className={compactControl} type="number" min={0} placeholder="To ₹" value={row.price_to ?? ""} onChange={(e) => rows.edit(i, { price_to: e.target.value ? Number(e.target.value) : null })} />
          <Button variant="ghost" className="h-10 px-3" aria-label={`Remove service ${i + 1}`} onClick={() => rows.removeAt(i)}>
            <Icon name="trash" className="h-4 w-4" />
          </Button>
        </fieldset>
      ))}
    </RowsCard>
  );
}

function RatesEditor({ business }: { business: Business }) {
  const { data: breeds } = useBreeds();
  const rows = useRows<RateRow>(business.rates);
  const { save, loading, error } = useSaveTable(business, rows.setSaved);
  const [problem, setProblem] = useState("");
  const offered = business.services.map((s) => s.service);

  function onSave() {
    const keys = rows.rows.map((r) => `${r.service}|${r.breed ?? ""}`);
    const bad = rows.rows.some((r) => !r.service || !(r.amount > 0)) || new Set(keys).size !== keys.length;
    setProblem(bad ? "Each row needs a service and a price, and each service and breed only once." : "");
    if (!bad) void save({ rates: rows.rows });
  }

  return (
    <RowsCard
      title="Rate card"
      hint={offered.length ? "Price per service and breed. Leave the breed as All breeds for your standard price." : "Add services first."}
      problem={problem}
      error={error}
      saved={rows.saved}
      loading={loading}
      onSave={onSave}
      actions={
        <Button variant="secondary" disabled={!offered.length} onClick={() => rows.add({ service: offered[0], breed: null, amount: 0 })}>
          <Icon name="plus" className="h-4 w-4" /> Add row
        </Button>
      }
    >
      {rows.rows.map((row, i) => (
        <fieldset key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-3 sm:grid-cols-[2fr_2fr_1fr_auto]">
          <legend className="sr-only">Rate {i + 1}</legend>
          <select aria-label="Service" className={compactControl} value={row.service} onChange={(e) => rows.edit(i, { service: e.target.value })}>
            {offered.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Breed" className={compactControl} value={row.breed ?? ""} onChange={(e) => rows.edit(i, { breed: e.target.value || null })}>
            <option value="">All breeds</option>
            {(breeds ?? []).map((b) => (
              <option key={b.name} value={b.name}>
                {b.name} ({b.species})
              </option>
            ))}
          </select>
          <input aria-label="Price" className={compactControl} type="number" min={0} value={row.amount} onChange={(e) => rows.edit(i, { amount: Number(e.target.value) })} />
          <Button variant="ghost" className="h-10 px-3" aria-label={`Remove rate ${i + 1}`} onClick={() => rows.removeAt(i)}>
            <Icon name="trash" className="h-4 w-4" />
          </Button>
        </fieldset>
      ))}
    </RowsCard>
  );
}

function HoursEditor({ business }: { business: Business }) {
  const rows = useRows<HoursRow>(
    DAYS.map((day) => business.hours.find((h) => h.day === day) ?? { day, opens_at: "10:00:00", closes_at: "20:00:00", is_closed: 0 }),
  );
  const { save, loading, error } = useSaveTable(business, rows.setSaved);
  const [problem, setProblem] = useState("");

  function onSave() {
    const bad = rows.rows.find((r) => !r.is_closed && (!r.opens_at || !r.closes_at || r.closes_at <= r.opens_at));
    setProblem(bad ? `${bad.day}: closing time must be after opening time.` : "");
    if (!bad) void save({ hours: rows.rows });
  }

  return (
    <RowsCard title="Opening hours" problem={problem} error={error} saved={rows.saved} loading={loading} onSave={onSave}>
      {rows.rows.map((row, i) => (
        <div key={row.day} className="grid grid-cols-[6.5rem_1fr_1fr_auto] items-center gap-2">
          <span className="text-sm font-medium">{row.day}</span>
          <input aria-label={`${row.day} opens`} type="time" className={compactControl} disabled={!!row.is_closed} value={(row.opens_at ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { opens_at: `${e.target.value}:00` })} />
          <input aria-label={`${row.day} closes`} type="time" className={compactControl} disabled={!!row.is_closed} value={(row.closes_at ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { closes_at: `${e.target.value}:00` })} />
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" className="accent-brand" checked={!!row.is_closed} onChange={(e) => rows.edit(i, { is_closed: e.target.checked ? 1 : 0 })} /> Closed
          </label>
        </div>
      ))}
    </RowsCard>
  );
}
