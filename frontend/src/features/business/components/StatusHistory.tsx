import { formatDate } from "@/lib/format";
import type { Business } from "@/features/business/api";

/** Verification history, newest first, with the verifier's reasons. */
export function StatusHistory({ history }: { history: Business["verification_history"] }) {
  if (!history.length) return null;
  return (
    <ol className="space-y-3 border-l-2 border-line pl-4">
      {[...history].reverse().map((h) => (
        <li key={`${h.status}-${h.changed_on}`}>
          <p className="font-semibold">{h.status}</p>
          <p className="text-sm text-ink-muted">{formatDate(h.changed_on)}</p>
          {h.note && (
            <p className="mt-1 text-sm">
              {h.reason_code && <span className="font-mono text-xs">{h.reason_code}: </span>}
              {h.note}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
