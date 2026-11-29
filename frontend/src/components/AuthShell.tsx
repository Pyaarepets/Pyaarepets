import type { ReactNode } from "react";
import { Logo } from "./Logo";

const POINTS = [
  "Grooming, vets, boarding, training and more",
  "Pet-care providers near you in Surat",
  "Book in minutes, manage everything in one place",
];

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-300/15 blur-3xl"
        />
        <Logo light />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Care your pets deserve, <span className="text-brand-300">made simple.</span>
          </h2>
          <ul className="mt-8 space-y-4 text-ink-100">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500 text-xs">✓</span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-ink-300">Launching first in Surat, Gujarat.</p>
      </aside>

      <main className="flex min-h-dvh flex-col px-4 py-6 sm:px-6 lg:justify-center lg:py-12">
        <div className="mb-8 lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink-900">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-ink-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
