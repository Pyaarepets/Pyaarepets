import { useState } from "react";
import { compactControl } from "@/components/ui";
import type { Business } from "@/features/business/api";
import { RowsCard } from "@/features/business/components/RowsEditor";
import { useRows } from "@/features/business/useRows";
import { useSaveTable } from "@/features/business/useSaveTable";
import type { HoursRow } from "@/features/care/api";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function HoursEditor({ business }: { business: Business }) {
  const rows = useRows<HoursRow>(
    DAYS.map((day) => business.hours.find((h) => h.day === day) ?? { day, opens_at: "10:00:00", closes_at: "20:00:00", is_closed: 0 }),
  );
  const { save, loading, error } = useSaveTable(business, rows.setSaved);
  const [problem, setProblem] = useState("");

  function onSave() {
    const bad = rows.rows.find((r) => !r.is_closed && (!r.opens_at || !r.closes_at || r.closes_at <= r.opens_at));
    const badBreak = rows.rows.find((r) => !r.is_closed && (r.break_from || r.break_to) && !(r.break_from && r.break_to && r.opens_at! < r.break_from && r.break_from < r.break_to && r.break_to < r.closes_at!));
    setProblem(bad ? `${bad.day}: closing time must be after opening time.` : badBreak ? `${badBreak.day}: the break must be within opening hours.` : "");
    if (!bad && !badBreak) void save({ hours: rows.rows });
  }

  return (
    <RowsCard title="Opening hours" problem={problem} error={error} saved={rows.saved} loading={loading} onSave={onSave}>
      {rows.rows.map((row, i) => (
        <div key={row.day} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[6.5rem_1fr_1fr_auto]">
          <span className="order-[-2] text-sm font-medium sm:order-none">{row.day}</span>
          <input aria-label={`${row.day} opens`} type="time" className={compactControl} disabled={!!row.is_closed} value={(row.opens_at ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { opens_at: `${e.target.value}:00` })} />
          <input aria-label={`${row.day} closes`} type="time" className={compactControl} disabled={!!row.is_closed} value={(row.closes_at ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { closes_at: `${e.target.value}:00` })} />
          <label className="order-[-1] flex items-center gap-1.5 justify-self-end text-sm sm:order-none">
            <input type="checkbox" className="accent-brand" checked={!!row.is_closed} onChange={(e) => rows.edit(i, { is_closed: e.target.checked ? 1 : 0 })} /> Closed
          </label>
          {!row.is_closed &&
            (row.break_from == null ? (
              <button type="button" className="col-span-full justify-self-start text-sm font-semibold text-brand-text" aria-label={`Add ${row.day} break`} onClick={() => rows.edit(i, { break_from: "13:00:00", break_to: "14:00:00" })}>
                + Add break
              </button>
            ) : (
              <div className="col-span-full flex flex-wrap items-center gap-2 text-sm">
                <span>Break</span>
                <input aria-label={`${row.day} break from`} type="time" className={compactControl} value={(row.break_from ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { break_from: `${e.target.value}:00` })} />
                <input aria-label={`${row.day} break to`} type="time" className={compactControl} value={(row.break_to ?? "").slice(0, 5)} onChange={(e) => rows.edit(i, { break_to: `${e.target.value}:00` })} />
                <button type="button" className="font-semibold text-danger" aria-label={`Remove ${row.day} break`} onClick={() => rows.edit(i, { break_from: null, break_to: null })}>
                  Remove
                </button>
              </div>
            ))}
        </div>
      ))}
    </RowsCard>
  );
}
