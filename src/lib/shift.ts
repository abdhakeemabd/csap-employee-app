import { differenceInSeconds, parse } from "date-fns";
import type { HomeResp } from "@/lib/api/types";
import { toDate } from "@/lib/format";

const DEFAULT_WORK = 8 * 3600;
const DEFAULT_BREAK = 3600;

export type ShiftPlan = {
  /** Work seconds needed for a full (or half) day: the shift's Min Working Hours. */
  requiredSeconds: number;
  /** Break the shift allows; breaks beyond it still delay the leave time. */
  breakAllowance: number;
  start: string | null; // "HH:mm"
  end: string | null;
  name: string | null;
  halfDay: string | null;
  /** True when the backend didn't send the rules and they were estimated from the shift times. */
  estimated: boolean;
};

/** Shift rules from the home API, or an estimate from the shift times (span minus a 1h break). */
export function shiftPlan(home?: HomeResp, fallback?: { start?: string | null; end?: string | null; name?: string | null }): ShiftPlan {
  if (home?.shift) {
    const s = home.shift;
    return {
      requiredSeconds: s.min_working_seconds,
      breakAllowance: s.max_break_seconds || DEFAULT_BREAK,
      start: s.start, end: s.end, name: s.name, halfDay: s.half_day_type, estimated: false,
    };
  }
  const start = to24(fallback?.start);
  const end = to24(fallback?.end);
  let required = DEFAULT_WORK;
  if (start && end) {
    let span = differenceInSeconds(parse(end, "HH:mm", new Date()), parse(start, "HH:mm", new Date()));
    if (span <= 0) span += 24 * 3600; // overnight shift
    if (span > DEFAULT_BREAK) required = span - DEFAULT_BREAK;
  }
  return { requiredSeconds: required, breakAllowance: DEFAULT_BREAK, start, end, name: fallback?.name ?? null, halfDay: null, estimated: true };
}

function to24(v?: string | null) {
  if (!v) return null;
  if (/^\d{1,2}:\d{2}$/.test(v)) return v.padStart(5, "0");
  const d = parse(v.toUpperCase(), "hh:mm a", new Date());
  return isNaN(d.getTime()) ? null : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export type LeaveEstimate =
  | { state: "not-started" }
  | { state: "working"; firstIn: Date; worked: number; breakTaken: number; remaining: number; leaveAt: Date; overtime: number }
  | { state: "out"; firstIn: Date; worked: number; breakTaken: number; remaining: number; leaveIfBackNow: Date | null };

/**
 * Leave time = first check-in + required work + every break taken so far.
 * While checked in that is simply "now + work still left", so it moves later
 * by exactly the length of each break, as the attendance engine counts it.
 */
export function estimateLeave(home: HomeResp, plan: ShiftPlan, now: number, updatedAt: number): LeaveEstimate {
  const punches = [...home.punches]
    .map((p) => ({ type: p.type, at: toDate(p.time_iso) }))
    .filter((p): p is { type: "IN" | "OUT"; at: Date } => !!p.at)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const firstIn = punches.find((p) => p.type === "IN")?.at;
  if (!firstIn) return { state: "not-started" };

  let breakTaken = 0;
  for (let i = 0; i < punches.length - 1; i++) {
    if (punches[i].type === "OUT" && punches[i + 1].type === "IN") breakTaken += differenceInSeconds(punches[i + 1].at, punches[i].at);
  }

  const running = home.is_currently_in;
  const worked = home.total_worked_seconds + (running ? Math.max(0, (now - updatedAt) / 1000) : 0);
  const remaining = Math.max(0, plan.requiredSeconds - worked);

  if (running) {
    return { state: "working", firstIn, worked, breakTaken, remaining, leaveAt: new Date(now + remaining * 1000), overtime: Math.max(0, worked - plan.requiredSeconds) };
  }
  return { state: "out", firstIn, worked, breakTaken, remaining, leaveIfBackNow: remaining > 0 ? new Date(now + remaining * 1000) : null };
}

/** 5400 -> "1h 30m", 600 -> "10m" */
export function dur(seconds: number) {
  const s = Math.max(0, Math.round(seconds / 60) * 60);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
