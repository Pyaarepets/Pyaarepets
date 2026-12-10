import { useState } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, ChipGroup, EmptyState, Loading, SelectField } from "@/components/ui";
import { useCategories, useSearchProviders } from "@/features/care/api";
import { VerifiedBadge } from "@/features/care/components/VerifiedBadge";
import { formatPrice } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** Find care: category and area filters; only approved providers ever appear. */
export default function FindCarePage() {
  usePageTitle("Find care");
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const { data: categories } = useCategories();
  const { data, error } = useSearchProviders(category, area);

  return (
    <>
      <TopBar band eyebrow="Surat pilot" title="Find pet care" subtitle="Groomers, vets, boarding and more in Surat" />
      <PageBody>
        <ChipGroup
          label="Category"
          options={[{ value: "", label: "All" }, ...(categories ?? []).map((c) => ({ value: c.name, label: c.name }))]}
          value={category}
          onChange={setCategory}
        />
        <SelectField
          label="Area"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="All of Surat"
          options={data?.areas ?? []}
          className="max-w-xs"
        />
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && (
          <p className="text-sm text-ink-muted" aria-live="polite">
            {data.providers.length} provider{data.providers.length === 1 ? "" : "s"} found
          </p>
        )}
        {data && !data.providers.length && (
          <EmptyState
            icon="search"
            title="No providers here yet"
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setArea("");
                  setCategory("");
                }}
              >
                Show all of Surat
              </Button>
            }
          >
            Try another area or category.
          </EmptyState>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.providers.map((p) => (
            <Link
              key={p.name}
              to={`/care/${p.name}`}
              className="rounded-lg border border-line bg-card p-4 shadow-card transition hover:border-brand"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold">{p.business_name}</h3>
                <VerifiedBadge />
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-sm text-ink-muted">
                <Icon name="pin" className="h-4 w-4" /> {p.area} · {p.categories.join(", ")}
              </p>
              {p.price_from != null && <p className="mt-2 font-semibold">From {formatPrice(p.price_from)}</p>}
            </Link>
          ))}
        </div>
      </PageBody>
    </>
  );
}
