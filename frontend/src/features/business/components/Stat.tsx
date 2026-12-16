import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { cx } from "@/lib/cx";

const BOX = "block rounded-lg border border-line bg-card p-4";

/** A number with its label; with `to` the whole card is a link, with `change` an ▲/▼ against last month. */
export function Stat({ label, value, to, change }: { label: string; value: number | string; to?: string; change?: { by: number; vs: string } }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 text-sm text-ink-muted">
        {label}
        {to && <Icon name="chevron" className="h-4 w-4 shrink-0" />}
      </span>
      <span className="mt-1 flex items-baseline gap-2">
        <span className="text-3xl font-bold text-ink">{value}</span>
        {change && change.by !== 0 && (
          <span className={cx("text-sm font-semibold", change.by > 0 ? "text-success" : "text-danger")} aria-label={`${change.by > 0 ? "up" : "down"} ${Math.abs(change.by)} on ${change.vs}`}>
            {change.by > 0 ? "▲" : "▼"} {Math.abs(change.by)}
          </span>
        )}
      </span>
    </>
  );
  return to ? (
    <Link to={to} className={cx(BOX, "transition hover:border-brand")}>
      {body}
    </Link>
  ) : (
    <div className={BOX}>{body}</div>
  );
}
