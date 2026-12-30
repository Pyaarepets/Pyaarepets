import { useState } from "react";
import { SelectField } from "@/components/ui";
import type { RateRow } from "@/features/care/api";
import { formatPrice } from "@/lib/format";

/** The provider's price per service and breed; rows without a breed apply to all breeds. */
export function RateCard({ rates }: { rates: RateRow[] }) {
  const [breed, setBreed] = useState("");
  const breeds = [...new Set(rates.map((r) => r.breed).filter((b): b is string => !!b))].sort();
  const shown = breed ? rates.filter((r) => r.breed === breed || !r.breed) : rates;
  const services = [...new Set(shown.map((r) => r.service))];

  return (
    <div className="space-y-3">
      {breeds.length > 0 && (
        <SelectField label="Your pet's breed" value={breed} onChange={(e) => setBreed(e.target.value)} placeholder="All breeds" options={breeds} className="max-w-xs" />
      )}
      <ul className="divide-y divide-line">
        {services.map((service) => (
          <li key={service} className="py-2.5">
            <p className="font-medium">{service}</p>
            {shown
              .filter((r) => r.service === service)
              .map((r) => (
                <div key={`${service}-${r.breed ?? "all"}-${r.pet_type ?? "All"}`} className="text-sm">
                  <p className="flex justify-between gap-3">
                    <span className="text-ink-muted">
                      {r.breed ?? "All breeds"}
                      {r.pet_type && r.pet_type !== "All" ? ` · ${r.pet_type}` : ""}
                      {r.duration_minutes ? ` · ${r.duration_minutes} min` : ""}
                      {r.home_service ? " · At home" : ""}
                    </span>
                    <span className="font-semibold">{r.price_type === "Custom quote" ? "Ask for quote" : `${r.price_type === "Starting from" ? "From " : ""}${formatPrice(r.amount)}`}</span>
                  </p>
                  {r.description && <p className="text-ink-muted">{r.description}</p>}
                </div>
              ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
