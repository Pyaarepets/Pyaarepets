// Display formatting (en-IN). Dates from Frappe arrive as "YYYY-MM-DD" or "YYYY-MM-DD HH:mm:ss".

const toDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value.replace(" ", "T"));

export function formatDate(value: string | null | undefined, opts: Intl.DateTimeFormatOptions = {}) {
  if (!value) return "";
  return toDate(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", ...opts });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "";
  return toDate(value).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Whole days from today until `value` (negative when past). */
export function daysUntil(value: string, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((toDate(value).getTime() - start.getTime()) / 86_400_000);
}

export function dueLabel(value: string, today = new Date()) {
  const days = daysUntil(value, today);
  if (days === 0) return "due today";
  if (days === 1) return "due tomorrow";
  if (days < 0) return `overdue by ${-days} day${days === -1 ? "" : "s"}`;
  return `in ${days} days`;
}

/** "3 yrs", "8 months", "2 weeks" from a date of birth. */
export function formatAge(dob: string | null | undefined, today = new Date()) {
  if (!dob) return "";
  const born = toDate(dob);
  let months = (today.getFullYear() - born.getFullYear()) * 12 + today.getMonth() - born.getMonth();
  if (today.getDate() < born.getDate()) months -= 1;
  const monthText = (n: number) => `${n} month${n > 1 ? "s" : ""}`;
  if (months >= 12) return `${Math.floor(months / 12)} yr${months >= 24 ? "s" : ""}${months % 12 ? ` ${monthText(months % 12)}` : ""}`;
  if (months >= 1) return monthText(months);
  const weeks = Math.max(0, Math.floor((today.getTime() - born.getTime()) / (7 * 86_400_000)));
  return `${weeks} week${weeks === 1 ? "" : "s"}`;
}

export function formatPrice(from: number | null | undefined, to?: number | null) {
  if (from == null) return "";
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  return to && to !== from ? `${inr(from)}–${inr(to)}` : inr(from);
}

/** "10:00:00" → "10 am", "20:30:00" → "8:30 pm". */
export function formatTime(value: string | null | undefined) {
  if (!value) return "";
  const [h, m] = value.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, "0")} ${suffix}` : `${hour} ${suffix}`;
}

export const todayISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "YYYY-MM-DD" plus `days`. */
export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
}

/** First day ("YYYY-MM-01") of the month `months` away from the month of `iso`. */
export function addMonths(iso: string, months: number) {
  const [y, m] = iso.split("-").map(Number);
  return todayISO(new Date(y, m - 1 + months, 1));
}

/** "10:42 am" from a Frappe datetime. */
export const formatClock = (value: string) => formatTime(value.slice(11, 16));

/** "Today", "Yesterday" or "12 Dec 2026" for a Frappe date or datetime. */
export function dayLabel(value: string, today = new Date()) {
  const days = daysUntil(value.slice(0, 10), today);
  if (days === 0) return "Today";
  if (days === -1) return "Yesterday";
  return formatDate(value.slice(0, 10));
}

/** A chat list time: the time today, "Yesterday", else the date. */
export function chatTime(value: string | null | undefined, today = new Date()) {
  if (!value) return "";
  const label = dayLabel(value, today);
  return label === "Today" ? formatClock(value) : label;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago" for a Frappe datetime. */
export function timeAgo(value: string, now = new Date()) {
  const minutes = Math.max(0, Math.floor((now.getTime() - toDate(value).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / (24 * 60));
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** "December" (or "Dec 2026" with `withYear`) for a "YYYY-MM" month or a Frappe date. */
export function formatMonth(value: string, withYear = false) {
  return toDate(value.length === 7 ? `${value}-01` : value.slice(0, 10)).toLocaleDateString("en-IN", withYear ? { month: "short", year: "numeric" } : { month: "long" });
}
