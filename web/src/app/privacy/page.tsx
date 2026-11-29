import type { Metadata } from "next";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Privacy Policy" };

// Placeholder: the legal text has not been written yet (tracked in docs/14_KNOWN_ISSUES.md).
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-4 text-ink-500">
        Our Privacy Policy is being finalised and will be published here before launch.
      </p>
    </main>
  );
}
