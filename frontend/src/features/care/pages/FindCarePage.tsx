import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, ChipGroup, EmptyState, Loading, SelectField, TextField } from "@/components/ui";
import { useCategories, useSearchProviders } from "@/features/care/api";
import { VerifiedBadge } from "@/features/care/components/VerifiedBadge";
import { formatPrice } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const SEARCH_DELAY_MS = 300;

/** Find care: search by business name, category (also from `?category=`) and area filters; only approved providers ever appear. */
export default function FindCarePage() {
  usePageTitle("Find care");
  const [params] = useSearchParams();
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  // Search once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);
  const { data: categories } = useCategories();
  const { data, error } = useSearchProviders(category, area, query);
  const clearAll = () => {
    setArea("");
    setCategory("");
    setSearch("");
    setQuery("");
  };

  return (
    <>
      <TopBar band eyebrow="Surat pilot" title="Find pet care" subtitle="Groomers, vets, boarding and more in Surat" />
      <PageBody>
        <TextField
          type="search"
          label="Search by business name"
          placeholder="e.g. Happy Paws"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          enterKeyHint="search"
          maxLength={100}
        />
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
            {data.providers.length} business{data.providers.length === 1 ? "" : "es"} found
          </p>
        )}
        {data && !data.providers.length && (
          <EmptyState
            icon="search"
            title="No businesses found"
            action={
              <Button
                variant="secondary"
                onClick={clearAll}
              >
                Show all of Surat
              </Button>
            }
          >
            Try another name, area or category.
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
