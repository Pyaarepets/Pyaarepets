import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, ButtonLink } from "@/components/ui";
import type { BusinessCounts } from "@/features/home/api";

const businesses = (count: number) => (count === 1 ? "business" : "businesses");
/** Sign-up or log-in link that continues to Find care, on the category the visitor chose. */
const authLink = (page: "/signup" | "/sign-in", category?: string) =>
  `${page}?next=${encodeURIComponent(category ? `/care?category=${encodeURIComponent(category)}` : "/care")}`;

/** For visitors: how many businesses there are by category; who they are needs an account. */
export function BusinessCountsCard({ counts }: { counts: BusinessCounts }) {
  const [chosen, setChosen] = useState<BusinessCounts["categories"][number] | null>(null);
  const close = () => setChosen(null);

  return (
    <div className="mt-10 max-w-xl">
      <section className="overflow-hidden rounded-lg border border-line bg-card shadow-card">
        <div className="p-4">
          <h2 className="text-lg font-semibold">
            {counts.total} verified {businesses(counts.total)} in Surat
          </h2>
          <p className="text-sm text-ink-muted">Sign up free to see names, prices and opening hours.</p>
        </div>
        <ul>
          {counts.categories.map((category) => (
            <li key={category.name} className="border-t border-line">
              <button
                type="button"
                onClick={() => setChosen(category)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-sunken"
              >
                <span className="flex-1 font-semibold">{category.name}</span>
                <span className="text-sm text-ink-muted">
                  {category.count} {businesses(category.count)}
                </span>
                <Icon name="chevron" className="h-4 w-4 text-ink-muted" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <ButtonLink to={authLink("/signup")} full className="mt-5">
        Sign up to see {counts.total === 1 ? "it" : "them"}
      </ButtonLink>
      <p className="mt-3 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link to={authLink("/sign-in")} className="font-semibold text-brand-text">
          Log in
        </Link>
      </p>
      {chosen && (
        <Sheet open onClose={close} title={`${chosen.count} ${chosen.name.toLowerCase()} ${businesses(chosen.count)} in Surat`}>
          <p className="text-sm text-ink-muted">
            Sign up free or log in to see {chosen.count === 1 ? "who it is, check" : "who they are, compare"} prices and send an enquiry.
          </p>
          <div className="mt-5 flex flex-col gap-3">
            <ButtonLink to={authLink("/signup", chosen.name)} full>
              Sign up
            </ButtonLink>
            <ButtonLink to={authLink("/sign-in", chosen.name)} variant="secondary" full>
              Log in
            </ButtonLink>
            <Button variant="ghost" full onClick={close}>
              Not now
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
