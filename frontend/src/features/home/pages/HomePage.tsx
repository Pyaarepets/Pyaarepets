import { Link } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { Logo } from "@/components/Logo";
import { useBusinessCounts } from "@/features/home/api";
import { BusinessCountsCard } from "@/features/home/components/BusinessCountsCard";
import { usePageTitle } from "@/lib/usePageTitle";

const SERVICES = ["Vet clinic", "Grooming", "Boarding & day-care", "Training", "Walking & sitting"];

const PRIMARY = "rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-on hover:bg-brand-deep";

export default function Home() {
  usePageTitle("");
  const { currentUser, isLoading } = useFrappeAuth();
  const visitor = !isLoading && !currentUser;
  const { data: counts, isLoading: counting } = useBusinessCounts(visitor);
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
          Find trusted pet care near you and keep your pet's health records in one place. Pet-care businesses manage enquiries, chats and reports from one app.
        </p>
        {visitor && counts?.total ? (
          <BusinessCountsCard counts={counts} />
        ) : (
          !counting && (
            <ul className="mt-14 flex flex-wrap gap-2" aria-label="Services">
              {SERVICES.map((s) => (
                <li key={s} className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink">
                  {s}
                </li>
              ))}
            </ul>
          )
        )}
      </main>
    </div>
  );
}
