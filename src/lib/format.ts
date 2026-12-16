import { format, formatDistanceToNowStrict, isValid, parse, parseISO } from "date-fns";

const DATE_PATTERNS = ["yyyy-MM-dd", "dd/MM/yyyy", "dd-MM-yyyy", "dd MMM yyyy", "yyyy-MM-dd HH:mm:ss", "dd/MM/yyyy HH:mm"];

/** Parses the many date shapes Django views return (ISO, dd/MM/yyyy, dd MMM yyyy…). */
export function toDate(value?: string | number | Date | null): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return isValid(value) ? value : null;
  if (typeof value === "number") return new Date(value);
  const iso = parseISO(value);
  if (isValid(iso)) return iso;
  for (const p of DATE_PATTERNS) {
    const d = parse(value, p, new Date());
    if (isValid(d)) return d;
  }
  const native = new Date(value);
  return isValid(native) ? native : null;
}

export function fmtDate(value?: string | Date | null, pattern = "dd MMM yyyy") {
  const d = toDate(value);
  return d ? format(d, pattern) : typeof value === "string" ? value : "—";
}

/** The app's one time style: 12-hour, no leading zero, upper-case AM/PM ("9:05 AM"). */
export const TIME_FORMAT = "h:mm a";

/** "09:38:00" | ISO datetime | "9:38 AM" → "9:38 AM" */
export function fmtTime(value?: string | null, pattern = TIME_FORMAT) {
  if (!value) return "—";
  if (/^\d{1,2}:\d{2}(:\d{2})?(\.\d+)?$/.test(value)) {
    const [h, m] = value.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return format(d, pattern);
  }
  const d = toDate(value);
  return d ? format(d, pattern) : value;
}

export function fromNow(value?: string | null) {
  const d = toDate(value);
  return d ? `${formatDistanceToNowStrict(d)} ago` : "";
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export function toNumber(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function money(v: unknown, opts: { decimals?: boolean; symbol?: string } = {}) {
  const n = toNumber(v);
  const s = (opts.decimals ? inr2 : inr).format(n);
  return opts.symbol === undefined ? `₹${s}` : `${opts.symbol}${s}`;
}

/** 8.05 hours | "08:03" | seconds → "08:03" */
export function hhmm(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function hhmmss(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${hhmm(s)}:${String(s % 60).padStart(2, "0")}`;
}

export function initials(name?: string | null) {
  if (!name) return "?";
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** Pulls the time out of strings like "07/12/2026 09:05 AM" or "2026-12-07 09:05 am" as "9:05 AM". */
export function clockText(value?: string | null) {
  if (!value || value.startsWith("--")) return null;
  const m = value.match(/(\d{1,2}):(\d{2})\s?([AP]M)/i);
  return m ? `${Number(m[1])}:${m[2]} ${m[3].toUpperCase()}` : value;
}
