// Report periods and the CSV download for a business's report.
import type { EnquiryStatus } from "@/features/care/api";
import { STATUS_LABELS, type ReportRow } from "@/features/business/api";
import { todayISO } from "@/lib/format";

export const PRESETS = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "last_3_months", label: "Last 3 months" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom" },
] as const;
export type Preset = (typeof PRESETS)[number]["value"];

/** First and last day ("YYYY-MM-DD") of a preset period, counted from `today`. Whole months, so coming appointments count. */
export function presetRange(preset: Exclude<Preset, "custom">, today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth();
  const day = (year: number, month: number, date: number) => todayISO(new Date(year, month, date));
  return {
    this_month: { from_date: day(y, m, 1), to_date: day(y, m + 1, 0) },
    last_month: { from_date: day(y, m - 1, 1), to_date: day(y, m, 0) },
    last_3_months: { from_date: day(y, m - 2, 1), to_date: day(y, m + 1, 0) },
    this_year: { from_date: day(y, 0, 1), to_date: day(y, 11, 31) },
  }[preset];
}

const HEADER = ["Received", "Parent", "Pet", "Species", "Breed", "Service", "Status", "Appointment"];
const cell = (value: string | null | undefined) => {
  const text = value ?? "";
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The report's rows as CSV (no phone numbers or health records: rows never carry them). */
export function toCsv(rows: ReportRow[]) {
  const lines = rows.map((r) =>
    [r.received.slice(0, 16), r.parent_name, r.pet_name, r.species, r.breed, r.service, STATUS_LABELS[r.status as EnquiryStatus], r.appointment_on?.slice(0, 16)]
      .map(cell)
      .join(","),
  );
  return [HEADER.join(","), ...lines].join("\n");
}

/** Save `text` as a file in the browser. */
export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}
