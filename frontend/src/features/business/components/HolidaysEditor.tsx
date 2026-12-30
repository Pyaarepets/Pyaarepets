import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, compactControl } from "@/components/ui";
import type { Business } from "@/features/business/api";
import { RowsCard } from "@/features/business/components/RowsEditor";
import { useRows } from "@/features/business/useRows";
import { useSaveTable } from "@/features/business/useSaveTable";
import type { Holiday } from "@/features/care/api";
import { todayISO } from "@/lib/format";

export function HolidaysEditor({ business }: { business: Business }) {
  const rows = useRows<Holiday>(business.holidays ?? []);
  const { save, loading, error } = useSaveTable(business, rows.setSaved);
  const [problem, setProblem] = useState("");

  function onSave() {
    const dates = rows.rows.map((r) => r.holiday_date);
    const bad = dates.some((d) => !d) || new Set(dates).size !== dates.length;
    setProblem(bad ? "Each holiday needs a date, and each date only once." : "");
    if (!bad) void save({ holidays: rows.rows });
  }

  return (
    <RowsCard
      title="Holidays and closures"
      hint="Days you are closed. Parents see the upcoming ones."
      problem={problem}
      error={error}
      saved={rows.saved}
      loading={loading}
      onSave={onSave}
      actions={
        <Button variant="secondary" onClick={() => rows.add({ holiday_date: todayISO(), reason: "" })}>
          <Icon name="plus" className="h-4 w-4" /> Add holiday
        </Button>
      }
    >
      {rows.rows.map((row, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input aria-label={`Holiday ${i + 1} date`} type="date" className={compactControl} value={row.holiday_date} onChange={(e) => rows.edit(i, { holiday_date: e.target.value })} />
          <input aria-label={`Holiday ${i + 1} reason`} placeholder="Reason" maxLength={80} className={compactControl} value={row.reason ?? ""} onChange={(e) => rows.edit(i, { reason: e.target.value })} />
          <Button variant="ghost" className="h-10 px-3" aria-label={`Remove holiday ${i + 1}`} onClick={() => rows.removeAt(i)}>
            <Icon name="trash" className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </RowsCard>
  );
}
