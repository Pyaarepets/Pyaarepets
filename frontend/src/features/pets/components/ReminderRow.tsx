import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { dueLabel, formatDate } from "@/lib/format";
import type { Reminder } from "@/features/pets/api";
import { RecordIcon } from "./RecordIcon";

export function ReminderRow({ reminder, petName, children }: { reminder: Reminder; petName?: string; children?: ReactNode }) {
  const done = reminder.status === "Done";
  return (
    <li className="rounded-lg border border-line bg-card p-4">
      <div className="flex items-center gap-3">
        {done ? (
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-success-tint text-success">
            <Icon name="check" className="h-5 w-5" />
          </span>
        ) : (
          <RecordIcon type={reminder.record_type} />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            {petName ? `${petName} · ` : ""}
            {reminder.title}
          </span>
          <span className="block text-sm text-ink-muted">
            {done
              ? `Done ${formatDate(reminder.completed_on)}`
              : `${formatDate(reminder.due_date, { weekday: "short" })} · ${dueLabel(reminder.due_date)}`}
          </span>
        </span>
      </div>
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </li>
  );
}
