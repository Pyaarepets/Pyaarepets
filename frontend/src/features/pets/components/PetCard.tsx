import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import type { Pet, Reminder } from "@/features/pets/api";
import { petSummary } from "@/features/pets/summary";
import { cx } from "@/lib/cx";
import { dueLabel } from "@/lib/format";

/** A pet in the list: photo, summary and one line on what needs attention next. */
export function PetCard({ pet, next }: { pet: Pet; next?: Reminder }) {
  const missing = pet.missing_details?.split(", ").find(Boolean);
  const [tone, icon, text] = next
    ? (["bg-accent-tint text-accent-text", "bell", `${next.title} · ${dueLabel(next.due_date)}`] as const)
    : pet.completeness < 100 && missing
      ? (["bg-brand-tint text-brand-text", "plus", `Profile ${pet.completeness}% · add ${missing.replace(/^(a|an|the) /, "")}`] as const)
      : (["bg-success-tint text-success", "check", "All care up to date"] as const);
  const details = [petSummary(pet), pet.latest_weight_kg && `${pet.latest_weight_kg} kg`].filter(Boolean).join(" · ");

  return (
    <Link
      to={`/pets/${pet.name}`}
      className="flex min-w-0 items-center gap-4 rounded-2xl border border-line bg-card p-3 shadow-card transition hover:border-brand"
    >
      {pet.photo ? (
        <img src={pet.photo} alt="" className="h-[72px] w-[72px] shrink-0 rounded-2xl object-cover" />
      ) : (
        <span aria-hidden="true" className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-2xl bg-brand-tint text-2xl font-bold text-brand-text">
          {pet.pet_name.charAt(0).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-semibold">{pet.pet_name}</span>
        <span className="block truncate text-sm text-ink-muted">{details}</span>
        <span className={cx("mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tone)}>
          <Icon name={icon} className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{text}</span>
        </span>
      </span>
      <Icon name="chevron" className="h-5 w-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
