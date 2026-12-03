import { useState } from "react";

/** Editable rows with local state; `saved` resets on every change. */
export function useRows<T>(initial: T[]) {
  const [rows, setRows] = useState<T[]>(initial);
  const [saved, setSaved] = useState(false);
  const change = (next: T[]) => {
    setRows(next);
    setSaved(false);
  };
  return {
    rows,
    saved,
    setSaved,
    edit: (i: number, patch: Partial<T>) => change(rows.map((row, j) => (j === i ? { ...row, ...patch } : row))),
    add: (row: T) => change([...rows, row]),
    removeAt: (i: number) => change(rows.filter((_, j) => j !== i)),
  };
}
