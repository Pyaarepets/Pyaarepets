import { Icon } from "@/components/Icon";
import { formatDate } from "@/lib/format";

/** "Verified" always says what was checked and when; it is not a guarantee (PRD trust rule). */
export function VerifiedBadge({ reviewedOn, scope }: { reviewedOn: string | null; scope?: string | null }) {
  return (
    <span className="block">
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-text">
        <Icon name="shield" className="h-3.5 w-3.5" /> Verified · reviewed {formatDate(reviewedOn)}
      </span>
      {scope && <span className="mt-1 block text-sm text-ink-muted">{scope}</span>}
    </span>
  );
}
