import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { TERMS_CONTACT, TERMS_EFFECTIVE_DATE, TERMS_INTRO, TERMS_SECTIONS } from "@/content/terms";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink-100 bg-white/80">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <Logo />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">PyaarePets – Discover. Connect. Care.</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Terms &amp; Conditions</h1>
        <p className="mt-2 text-sm text-ink-500">Effective date: {TERMS_EFFECTIVE_DATE}</p>

        <div className="mt-8 space-y-4 text-[15px] leading-7 text-ink-700">
          {TERMS_INTRO.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>

        <nav aria-label="Contents" className="mt-8 rounded-2xl bg-white p-5 shadow-card">
          <p className="mb-3 text-sm font-semibold">Contents</p>
          <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
            {TERMS_SECTIONS.map((s, i) => (
              <li key={s.title}>
                <a href={`#section-${i + 1}`} className="text-brand-700 hover:underline">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
            <li>
              <a href="#section-contact" className="text-brand-700 hover:underline">
                {TERMS_SECTIONS.length + 1}. Contact Us
              </a>
            </li>
          </ol>
        </nav>

        <div className="mt-10 space-y-10">
          {TERMS_SECTIONS.map((s, i) => (
            <section key={s.title} id={`section-${i + 1}`} className="scroll-mt-6">
              <h2 className="text-xl font-bold tracking-tight">
                {i + 1}. {s.title}
              </h2>
              <div className="mt-3 space-y-3 text-[15px] leading-7 text-ink-700">
                {s.blocks.map((b, j) =>
                  "p" in b ? (
                    <p key={j}>{b.p}</p>
                  ) : (
                    <ul key={j} className="list-disc space-y-1.5 pl-5 marker:text-brand-400">
                      {b.ul.map((li) => (
                        <li key={li}>{li}</li>
                      ))}
                    </ul>
                  ),
                )}
              </div>
            </section>
          ))}

          <section id="section-contact" className="scroll-mt-6">
            <h2 className="text-xl font-bold tracking-tight">{TERMS_SECTIONS.length + 1}. Contact Us</h2>
            <p className="mt-3 text-[15px] leading-7 text-ink-700">
              For questions, complaints or assistance relating to these Terms, please contact:
            </p>
            <address className="mt-4 rounded-2xl bg-white p-5 text-[15px] not-italic leading-7 shadow-card">
              <strong>{TERMS_CONTACT.name}</strong>
              <br />
              Website: {TERMS_CONTACT.website}
              <br />
              Email:{" "}
              <a href={`mailto:${TERMS_CONTACT.email}`} className="text-brand-700 hover:underline">
                {TERMS_CONTACT.email}
              </a>
              <br />
              Contact Number:{" "}
              <a href={`tel:${TERMS_CONTACT.phone.replace(/\s/g, "")}`} className="text-brand-700 hover:underline">
                {TERMS_CONTACT.phone}
              </a>
              <br />
              Registered Business Address: {TERMS_CONTACT.address}
            </address>
          </section>
        </div>

        <p className="mt-12 border-t border-ink-100 pt-6 text-center text-sm font-medium text-ink-500">
          PyaarePets – Because Every Pet Deserves Love, Care and Happiness.
        </p>
      </main>
    </div>
  );
}
