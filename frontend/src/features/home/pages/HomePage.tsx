import { Link } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { Logo } from "@/components/Logo";
import { usePageTitle } from "@/lib/usePageTitle";

const SERVICES = ["Grooming", "Veterinary", "Boarding", "Daycare", "Training", "Walking", "Pet sitting", "Pet taxi"];

const PRIMARY = "rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-600";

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
              <Link to="/my-profile" className={PRIMARY}>
                My profile
              </Link>
            ) : (
              <>
                <Link to="/sign-in" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-white">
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
        <p className="inline-flex rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-800">
          Coming soon to Surat
        </p>
        <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-ink-900 sm:text-6xl">
          Pet care your family can <span className="text-brand-500">trust</span>.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-500">
          Discover and book pet-care services near you. Providers can run their whole business from one place.
        </p>
        <ul className="mt-14 flex flex-wrap gap-2" aria-label="Services">
          {SERVICES.map((s) => (
            <li key={s} className="rounded-full border border-ink-100 bg-white px-4 py-2 text-sm font-medium text-ink-700">
              {s}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
