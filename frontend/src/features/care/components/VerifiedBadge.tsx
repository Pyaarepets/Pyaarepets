import { Icon } from "@/components/Icon";
import { formatDate } from "@/lib/format";

/** "Verified by Pyaare Pets", with the month it was verified ("since Dec 2026") when known. */
export function VerifiedBadge({ since }: { since?: string | null }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-text">
        <Icon name="shield" className="h-3.5 w-3.5" /> Verified by Pyaare Pets
      </span>
      {since && <span className="text-sm text-ink-muted">since {formatDate(since, { day: undefined })}</span>}
    </span>
  );
}
