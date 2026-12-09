import { Icon } from "@/components/Icon";

/** "✓ Verified": our team reviewed this business's documents; `scope` says what was checked. */
export function VerifiedBadge({ scope }: { scope?: string | null }) {
  return (
    <span className="block">
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-text">
        <Icon name="shield" className="h-3.5 w-3.5" /> Verified
      </span>
      {scope && <span className="mt-1 block text-sm text-ink-muted">{scope}</span>}
    </span>
  );
}
