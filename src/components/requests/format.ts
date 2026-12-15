import type { AnyRequest } from "@/lib/api/types";

/**
 * Card text for /employee/requests/ items, in the Figma's wording ("Missed punch · 3 Dec", "9:05 AM → 6:30 PM").
 * The backend sends generic titles ("Punch Request", "Salary Advance"), long dates ("03 December 2026",
 * "04 Jan - 08 Jan 2027"), the category, punch times ("09:05 AM" / "--") and a formatted amount ("₹15,000").
 */

/** "03 December 2026" → "3 Dec"; "04 Jan - 08 Jan 2027" → "4 Jan – 8 Jan". */
export function shortDate(s?: string | null) {
  if (!s) return "";
  return s
    .split(/\s+-\s+/)
    .map((part) => part.replace(/\s+\d{4}$/, "").replace(/^0/, "").replace(/^(\d+)\s+([A-Za-z]{3})[a-z]*/, "$1 $2"))
    .join(" – ");
}

/** "09:05 AM" → "9:05 AM"; "--" / "" → "". */
const time = (t?: string | null) => (t && t !== "--" ? t.replace(/^0(\d)/, "$1") : "");

const sentence = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s);

export function requestTitle(r: AnyRequest) {
  const when = shortDate(r.date_display);
  const name =
    r.type === "advance_salary" ? "Salary advance"
    : r.type === "remote" ? "Remote work"
    : sentence(r.category || (r.type === "delete_punch" ? "Delete punch" : "Attendance"));
  return r.type === "advance_salary" || !when ? name : `${name} · ${when}`;
}

export function requestSubtitle(r: AnyRequest) {
  if (r.type === "attendance") {
    const a = time(r.clock_in), b = time(r.clock_out);
    if (a || b) return a && b ? `${a} → ${b}` : a ? `Check-in ${a}` : `Check-out ${b}`;
  }
  if (r.type === "delete_punch" && time(r.clock_in)) return `Punch at ${time(r.clock_in)}`;
  if (r.type === "remote" && r.total_days) {
    const n = Number(r.total_days);
    return Number.isFinite(n) ? `${n} day${n === 1 ? "" : "s"}` : r.total_days;
  }
  if (r.type === "advance_salary" && r.amount) return r.amount;
  return r.reason || "—";
}
