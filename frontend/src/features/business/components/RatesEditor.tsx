import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, compactControl } from "@/components/ui";
import { categoryNames, useServices, type Business } from "@/features/business/api";
import { RowsCard } from "@/features/business/components/RowsEditor";
import { useRows } from "@/features/business/useRows";
import { useSaveTable } from "@/features/business/useSaveTable";
import type { RateRow } from "@/features/care/api";
import { useBreeds } from "@/features/pets/api";
import { cx } from "@/lib/cx";

export function RatesEditor({ business }: { business: Business }) {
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
    const keys = rows.rows.map((r) => `${r.service}|${r.breed ?? ""}|${r.pet_type ?? "All"}`);
    const bad = rows.rows.some((r) => !r.service || (r.price_type !== "Custom quote" && !(r.amount > 0))) || new Set(keys).size !== keys.length;
    setProblem(bad ? "Each row needs a service and a price, and each service, breed and pet type only once." : "");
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
          <details className="col-span-full">
            <summary className="cursor-pointer py-1 text-sm font-semibold text-brand-text">More options{row.is_inactive ? " · hidden from parents" : ""}</summary>
            <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3">
              <select aria-label="Price type" className={cx(compactControl, "pr-8")} value={row.price_type ?? "Fixed"} onChange={(e) => rows.edit(i, { price_type: e.target.value as RateRow["price_type"] })}>
                <option>Fixed</option>
                <option>Starting from</option>
                <option>Custom quote</option>
              </select>
              <select aria-label="Pet type" className={cx(compactControl, "pr-8")} value={row.pet_type ?? "All"} onChange={(e) => rows.edit(i, { pet_type: e.target.value as RateRow["pet_type"] })}>
                <option value="All">All pets</option>
                <option>Dog</option>
                <option>Cat</option>
              </select>
              <input aria-label="Duration in minutes" placeholder="Minutes" className={compactControl} type="number" min={0} value={row.duration_minutes || ""} onChange={(e) => rows.edit(i, { duration_minutes: Number(e.target.value) })} />
              <input aria-label="What is included" placeholder="What is included" maxLength={200} className={cx(compactControl, "col-span-full")} value={row.description ?? ""} onChange={(e) => rows.edit(i, { description: e.target.value })} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="accent-brand" checked={!!row.home_service} onChange={(e) => rows.edit(i, { home_service: e.target.checked ? 1 : 0 })} /> Available at home
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="accent-brand" checked={!!row.is_inactive} onChange={(e) => rows.edit(i, { is_inactive: e.target.checked ? 1 : 0 })} /> Hide from parents
              </label>
            </div>
          </details>
        </fieldset>
      ))}
    </RowsCard>
  );
}
