import { useState } from "react";
import { Link } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, EmptyState, Loading, SelectField } from "@/components/ui";
import { useCategories, useSearchProviders } from "@/features/care/api";
import { VerifiedBadge } from "@/features/care/components/VerifiedBadge";
import { cx } from "@/lib/cx";
import { formatPrice } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** PP-11 Find care: category and area filters; only approved providers ever appear. */
export default function FindCarePage() {
  usePageTitle("Find care");
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const { data: categories } = useCategories();
  const { data, error } = useSearchProviders(category, area);

  return (
    <>
      <TopBar title="Find care" subtitle="Verified providers in Surat" />
      <PageBody>
        <section className="rounded-lg bg-brand-deep p-5 text-white">
          <p className="text-sm font-semibold uppercase tracking-wider text-white/80">Care you can check</p>
          <h2 className="mt-1 text-xl font-bold">Only approved providers appear here.</h2>
          <p className="mt-1 text-sm text-white/80">Every badge shows the documents we reviewed and when.</p>
        </section>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Category">
          {[{ name: "", category_name: "All" }, ...(categories ?? [])].map((c) => (
            <button
              key={c.name || "all"}
              type="button"
              aria-pressed={category === c.name}
              onClick={() => setCategory(c.name)}
              className={cx(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold",
                category === c.name ? "border-brand bg-brand-tint text-brand-text" : "border-line bg-card text-ink-muted",
              )}
            >
              {c.category_name}
            </button>
          ))}
        </div>
        <SelectField
          label="Area"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="All Surat"
          options={data?.areas ?? []}
          className="max-w-xs"
        />
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && (
          <p className="text-sm text-ink-muted" aria-live="polite">
            {data.providers.length} verified result{data.providers.length === 1 ? "" : "s"}
          </p>
        )}
        {data && !data.providers.length && (
          <EmptyState
            icon="search"
            title="No verified providers here yet"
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
            Try a nearby area or another category. We're verifying new providers every week.
          </EmptyState>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.providers.map((p) => (
            <Link
              key={p.name}
              to={`/care/${p.name}`}
              className="rounded-lg border border-line bg-card p-4 shadow-card transition hover:border-brand"
            >
              <h3 className="text-lg font-semibold">{p.business_name}</h3>
              <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <Icon name="pin" className="h-4 w-4" /> {p.area}
                </span>
                <span>{p.category}</span>
                {p.price_from != null && <span>{formatPrice(p.price_from, p.price_to)} indicative</span>}
              </p>
              <div className="mt-3">
                <VerifiedBadge reviewedOn={p.verified_on} />
              </div>
            </Link>
          ))}
        </div>
      </PageBody>
    </>
  );
}
