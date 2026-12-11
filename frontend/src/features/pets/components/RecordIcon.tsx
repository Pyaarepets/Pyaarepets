import { Icon, type IconName } from "@/components/Icon";
import type { RecordType } from "@/features/pets/api";
import { cx } from "@/lib/cx";

const LOOK: Record<RecordType, { icon: IconName; tone: string }> = {
  Vaccination: { icon: "syringe", tone: "bg-brand-tint text-brand-text" },
  Deworming: { icon: "pill", tone: "bg-info-tint text-info" },
  "Vet Visit": { icon: "stethoscope", tone: "bg-info-tint text-info" },
  Medication: { icon: "pill", tone: "bg-accent-tint text-accent-text" },
  Weight: { icon: "scale", tone: "bg-success-tint text-success" },
  "Allergy / Condition": { icon: "alert", tone: "bg-warning-tint text-warning" },
  Other: { icon: "file", tone: "bg-sunken text-ink-muted" },
};

/** The icon tile for a health record type; reminders without a record type get a bell. */
export function RecordIcon({ type }: { type?: RecordType | null }) {
  const look = type ? LOOK[type] : { icon: "bell" as IconName, tone: "bg-accent-tint text-accent-text" };
  return (
    <span aria-hidden="true" className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", look.tone)}>
      <Icon name={look.icon} className="h-5 w-5" />
    </span>
  );
}
