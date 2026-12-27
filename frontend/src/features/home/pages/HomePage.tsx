import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { Sheet } from "@/components/Sheet";
import { useCategories, useSearchProviders } from "@/features/care/api";
import { usePageTitle } from "@/lib/usePageTitle";

const SERVICES = ["Grooming", "Veterinary", "Boarding", "Daycare", "Training", "Walking", "Pet sitting", "Pet taxi"];

const PRIMARY = "rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-on hover:bg-brand-deep";

export default function Home() {
  usePageTitle("");
  const { currentUser, isLoading } = useFrappeAuth();
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        {!isLoading && (
          <nav className="flex items-center gap-2">
            {currentUser ? (
              <Link to="/home" className={PRIMARY}>
                Open PyaarePets
              </Link>
            ) : (
              <>
                <Link to="/sign-in" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink hover:bg-card">
                  Log in
                </Link>
                <Link to="/signup" className={PRIMARY}>
                  Sign up
                </Link>
              </>
            )}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-20">
        <p className="inline-flex rounded-full bg-brand-tint px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-text">
          Now in Surat
        </p>
        <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-6xl">
          Pet care your family can <span className="text-brand-text">trust</span>.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-muted">
          Find trusted pet care near you and keep your pet's health records in one place. Pet-care businesses manage
          enquiries, chats and reports from one app.
        </p>
        {!isLoading && !currentUser ? <Directory fallback={<Services />} /> : <Services />}
      </main>
    </div>
  );
}

function Services() {
  return (
    <ul className="mt-14 flex flex-wrap gap-2" aria-label="Services">
      {SERVICES.map((s) => (
        <li key={s} className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink">
          {s}
        </li>
      ))}
    </ul>
  );
}

const plural = (n: number) => `${n} ${n === 1 ? "business" : "businesses"}`;

/** Visitors see how many approved businesses each category has; names and prices need an account. */
function Directory({ fallback }: { fallback: ReactNode }) {
  const { data: categories } = useCategories();
  const { data } = useSearchProviders("", "");
  const [picked, setPicked] = useState<{ name: string; count: number } | null>(null);

  const providers = data?.providers ?? [];
  const rows = (categories ?? [])
    .map(({ name }) => ({ name, count: providers.filter((p) => p.categories.includes(name)).length }))
    .filter((row) => row.count > 0);
  if (!rows.length) return fallback;

  return (
    <div className="mt-10 max-w-xl">
      <section className="overflow-hidden rounded-lg border border-line bg-card shadow-card">
        <div className="border-b border-line p-4">
          <h2 className="text-lg font-semibold">
            {providers.length} verified {providers.length === 1 ? "business" : "businesses"} in Surat
          </h2>
          <p className="text-sm text-ink-muted">Sign up free to see names, prices and opening hours.</p>
        </div>
        <ul aria-label="Services">
          {rows.map((row) => (
            <li key={row.name} className="border-b border-line last:border-0">
              <button
                type="button"
                onClick={() => setPicked(row)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-sunken"
              >
                <span className="flex-1 font-semibold">{row.name}</span>
                <span className="text-sm text-ink-muted">{plural(row.count)}</span>
                <Icon name="chevron" className="h-4 w-4 text-ink-muted" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Link to="/signup" className={`${PRIMARY} mt-5 block text-center`}>
        Sign up to see them
      </Link>
      <p className="mt-3 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link to="/sign-in" className="font-semibold text-brand-text">
          Log in
        </Link>
      </p>
      <Sheet
        open={!!picked}
        onClose={() => setPicked(null)}
        title={picked ? `${picked.name}: ${plural(picked.count)} in Surat` : ""}
      >
        <p className="text-sm text-ink-muted">
          Sign up free or log in to see who they are, compare prices and send an enquiry.
        </p>
        <div className="mt-5 flex flex-col gap-3">
          <Link to="/signup" className={`${PRIMARY} text-center`}>
            Sign up
          </Link>
          <Link to="/sign-in" className="rounded-xl border border-line px-4 py-2.5 text-center text-sm font-semibold">
            Log in
          </Link>
          <button type="button" onClick={() => setPicked(null)} className="py-2.5 text-sm font-semibold">
            Not now
          </button>
        </div>
      </Sheet>
    </div>
  );
}
