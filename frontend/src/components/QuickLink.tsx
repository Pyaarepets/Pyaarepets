import { Link } from "react-router-dom";
import { Icon, type IconName } from "@/components/Icon";

/** Shortcut tile used on Home and the pet profile. */
export function QuickLink({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-lg border border-line bg-card p-3.5 text-sm font-semibold transition hover:border-brand"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-tint text-brand-text">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      {label}
    </Link>
  );
}
