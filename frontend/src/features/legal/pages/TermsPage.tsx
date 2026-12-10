import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { SelectField } from "@/components/ui";
import { TERMS_CONTACT, TERMS_EFFECTIVE_DATE, TERMS_INTRO, TERMS_SECTIONS } from "@/features/legal/terms-content";
import { usePageTitle } from "@/lib/usePageTitle";

const CONTENTS = [
  ...TERMS_SECTIONS.map((s, i) => ({ id: `section-${i + 1}`, label: `${i + 1}. ${s.title}` })),
  { id: "section-contact", label: `${TERMS_SECTIONS.length + 1}. Contact Us` },
];
const WORDS = [...TERMS_INTRO, ...TERMS_SECTIONS.flatMap((s) => s.blocks.flatMap((b) => ("p" in b ? [b.p] : b.ul)))]
  .join(" ")
  .split(/\s+/).length;
const READ_MINUTES = Math.max(1, Math.round(WORDS / 200));
const pad = (n: number) => String(n).padStart(2, "0");

/** The Terms & Conditions, published verbatim: contents sidebar (a dropdown on phones), numbered sections. */
export default function TermsPage() {
  usePageTitle("Terms & Conditions");
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const intro = TERMS_INTRO.slice(0, -1);
  const agreement = TERMS_INTRO.at(-1);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur print:static">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <nav aria-label="Legal" className="flex gap-1 text-sm font-semibold print:hidden">
            <span aria-current="page" className="rounded-full bg-brand-tint px-3 py-1.5 text-brand-text">
              Terms
            </span>
            <Link to="/privacy" className="rounded-full px-3 py-1.5 text-ink-muted hover:bg-sunken">
              Privacy
            </Link>
            <Link to="/help" className="rounded-full px-3 py-1.5 text-ink-muted hover:bg-sunken">
              Help
            </Link>
          </nav>
        </div>
      </header>

      <div className="bg-gradient-to-b from-brand-tint via-brand-tint/60 to-page">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-10 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-text">Legal · PyaarePets – Discover. Connect. Care.</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Terms &amp; Conditions</h1>
          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 font-medium shadow-card">
              <Icon name="calendar" className="h-4 w-4 text-brand-text" />
              <span>Effective date: {TERMS_EFFECTIVE_DATE}</span>
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 font-medium shadow-card">
              <Icon name="clock" className="h-4 w-4 text-brand-text" />
              {CONTENTS.length} sections · about {READ_MINUTES} min read
            </li>
            <li className="print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 font-semibold text-brand-text shadow-card hover:bg-sunken"
              >
                <Icon name="print" className="h-4 w-4" /> Print or save as PDF
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-[16rem_1fr]">
        <aside className="print:hidden">
          <SelectField
            label="Jump to section"
            className="lg:hidden"
            options={CONTENTS.map((c) => ({ value: c.id, label: c.label }))}
            placeholder="Choose a section"
            value=""
            onChange={(e) => jump(e.target.value)}
          />
          <nav aria-label="Contents" className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] overflow-y-auto lg:block">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">On this page</p>
            <ol className="space-y-0.5 border-l border-line text-sm">
              {CONTENTS.map((c) => (
                <li key={c.id}>
                  <a href={`#${c.id}`} className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-ink-muted hover:border-brand hover:text-brand-text">
                    {c.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">
          <div className="space-y-4 rounded-2xl bg-card p-5 text-[15px] leading-7 shadow-card sm:p-7">
            {intro.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="rounded-xl bg-brand-tint px-4 py-3 font-medium text-brand-text">{agreement}</p>
          </div>

          {TERMS_SECTIONS.map((s, i) => (
            <Section key={s.title} id={`section-${i + 1}`} number={i + 1} title={s.title}>
              {s.blocks.map((b, j) =>
                "p" in b ? (
                  <p key={j}>{b.p}</p>
                ) : (
                  <ul key={j} className="list-disc space-y-1.5 pl-5 marker:text-brand">
                    {b.ul.map((li) => (
                      <li key={li}>{li}</li>
                    ))}
                  </ul>
                ),
              )}
            </Section>
          ))}

          <Section id="section-contact" number={TERMS_SECTIONS.length + 1} title="Contact Us">
            <p>For questions, complaints or assistance relating to these Terms, please contact:</p>
            <address className="rounded-xl bg-sunken p-4 not-italic">
              <strong>{TERMS_CONTACT.name}</strong>
              <br />
              Website: {TERMS_CONTACT.website}
              <br />
              Email:{" "}
              <a href={`mailto:${TERMS_CONTACT.email}`} className="font-semibold text-brand-text hover:underline">
                {TERMS_CONTACT.email}
              </a>
              <br />
              Contact Number:{" "}
              <a href={`tel:${TERMS_CONTACT.phone.replace(/\s/g, "")}`} className="font-semibold text-brand-text hover:underline">
                {TERMS_CONTACT.phone}
              </a>
              <br />
              Registered Business Address: {TERMS_CONTACT.address}
            </address>
          </Section>

          <p className="pt-4 text-center text-sm font-medium text-ink-muted">
            PyaarePets – Because Every Pet Deserves Love, Care and Happiness.
          </p>
        </main>
      </div>

      <footer className="border-t border-line py-6 text-center text-sm text-ink-muted">© 2026 PyaarePets · Surat, Gujarat</footer>

      {scrolled && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lift print:hidden"
        >
          <Icon name="up" className="h-4 w-4" /> Back to top
        </button>
      )}
    </div>
  );
}

function Section({ id, number, title, children }: { id: string; number: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-2xl bg-card p-5 shadow-card sm:p-7">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-tint text-sm font-bold text-brand-text">
          {pad(number)}
        </span>
        <h2 className="pt-1 text-xl font-bold tracking-tight">
          <span className="sr-only">{number}. </span>
          {title}
        </h2>
      </div>
      <div className="mt-4 space-y-3 text-[15px] leading-7 text-ink">{children}</div>
    </section>
  );
}
