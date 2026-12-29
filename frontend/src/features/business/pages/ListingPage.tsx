import { useState } from "react";
import { Navigate } from "react-router-dom";
import { PageBody, PageError, TopBar } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { Button, Card, Loading, compactControl } from "@/components/ui";
import { categoryNames, useBusiness, useBusinessActions, useServices, type Business } from "@/features/business/api";
import { AddBranchCard } from "@/features/business/components/AddBranchCard";
import { BranchSwitcher } from "@/features/business/components/BranchSwitcher";
import { useBranch } from "@/features/business/useBranch";
import { BusinessForm } from "@/features/business/components/BusinessForm";
import { GalleryCard } from "@/features/business/components/GalleryCard";
import { RowsCard } from "@/features/business/components/RowsEditor";
import { useRows } from "@/features/business/useRows";
import { cx } from "@/lib/cx";
import type { HoursRow, RateRow } from "@/features/care/api";
import { useBreeds } from "@/features/pets/api";
import { usePageTitle } from "@/lib/usePageTitle";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Business details, rate card and opening hours. */
export default function ListingPage() {
  usePageTitle("Business details");
  const { account, id } = useBranch();
  const { data: business, error } = useBusiness(id);
  if (error) return <PageError title="Business details" back="/account" error={error} />;
  // No application yet: the business page is where it starts.
  if (account && !account.business) return <Navigate to="/business" replace />;
  if (!business) return <Loading />;
  return (
    <>
      <TopBar title="Business details" subtitle="What parents see on your listing" back="/account" />
      <PageBody key={business.name}>
        <BranchSwitcher />
        <Card>
          <h2 className="mb-3 text-lg font-semibold">About your business</h2>
          <BusinessForm business={business} />
        </Card>
        <GalleryCard business={business} />
        <RatesEditor business={business} />
        <HoursEditor business={business} />
        <AddBranchCard />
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

function RatesEditor({ business }: { business: Business }) {
  const { data: breeds } = useBreeds();
  const rows = useRows<RateRow>(business.rates);
  const { save, loading, error } = useSaveTable(business, rows.setSaved);
  const [problem, setProblem] = useState("");
  const services = useServices(categoryNames(business)).data;
  const offered = (services ?? []).map((s) => s.name);
  const hint = !services
    ? "Loading services…"
    : offered.length
      ? "Price per service and breed. Leave the breed as All breeds for your standard price."
      : "No services are set up for your categories yet. Contact support and we'll add them.";

  function onSave() {
    const keys = rows.rows.map((r) => `${r.service}|${r.breed ?? ""}`);
    const bad = rows.rows.some((r) => !r.service || !(r.amount > 0)) || new Set(keys).size !== keys.length;
    setProblem(bad ? "Each row needs a service and a price, and each service and breed only once." : "");
    if (!bad) void save({ rates: rows.rows });
  }

  return (
    <RowsCard
      title="Rate card"
      hint={hint}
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
          <select aria-label="Service" className={cx(compactControl, "pr-8")} value={row.service} onChange={(e) => rows.edit(i, { service: e.target.value })}>
            {offered.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Breed" className={cx(compactControl, "pr-8")} value={row.breed ?? ""} onChange={(e) => rows.edit(i, { breed: e.target.value || null })}>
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
        <div key={row.day} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[6.5rem_1fr_1fr_auto]">
          <span className="order-[-2] text-sm font-medium sm:order-none">{row.day}</span>
          <input aria-label={`${row.day} opens`} type="time" className={compactControl} disabled={!!row.is_closed} value={(row.opens_at ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { opens_at: `${e.target.value}:00` })} />
          <input aria-label={`${row.day} closes`} type="time" className={compactControl} disabled={!!row.is_closed} value={(row.closes_at ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { closes_at: `${e.target.value}:00` })} />
          <label className="order-[-1] flex items-center gap-1.5 justify-self-end text-sm sm:order-none">
            <input type="checkbox" className="accent-brand" checked={!!row.is_closed} onChange={(e) => rows.edit(i, { is_closed: e.target.checked ? 1 : 0 })} /> Closed
          </label>
        </div>
      ))}
    </RowsCard>
  );
}
