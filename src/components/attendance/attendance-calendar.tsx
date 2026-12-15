"use client";

import { useMemo } from "react";
import { addDays, eachDayOfInterval, endOfMonth, format, getDay, isSameDay, startOfDay } from "date-fns";
import type { AttendanceLogEntry } from "@/lib/api/types";
import { Surface } from "@/components/shared/page";
import { Skeleton } from "@/components/ui/skeleton";
import { toDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { statusKind, type Kind } from "./utils";

const HEAD = ["M", "T", "W", "T", "F", "S", "S"];

const CELL: Partial<Record<Kind | "today" | "plain", string>> = {
  present: "bg-teal-300/[0.13] text-teal-300",
  late: "bg-amber-300/[0.16] text-amber-300",
  absent: "bg-red-400/[0.14] text-red-300",
  half: "bg-blue-300/[0.13] text-blue-300",
  leave: "bg-violet-400/[0.2] text-violet-300",
  holiday: "bg-pink-300/[0.14] text-pink-300",
  off: "text-white/30",
  today: "bg-violet-300 font-semibold text-violet-950 shadow-[0_6px_20px_-4px_rgb(196_181_253/0.55)]",
  plain: "bg-white/[0.045] text-white/70",
};

const LEGEND: { kind: Kind; label: string; dot: string; always?: boolean }[] = [
  { kind: "present", label: "Present", dot: "bg-teal-300", always: true },
  { kind: "late", label: "Late", dot: "bg-amber-300", always: true },
  { kind: "leave", label: "Leave", dot: "bg-violet-400", always: true },
  { kind: "holiday", label: "Holiday", dot: "bg-pink-300", always: true },
  { kind: "absent", label: "Absent", dot: "bg-red-400" },
  { kind: "half", label: "Half day", dot: "bg-blue-300" },
];

/**
 * Month calendar tinted by each day's attendance status. Days without a log entry fall back to
 * holidays (holiday list), upcoming leaves (home API) and the weekdays the log marks as week off.
 */
export function AttendanceCalendar({
  year, month, entries, holidays, leaves, loading,
}: {
  year: number;
  month: number; // 1-12
  entries: AttendanceLogEntry[];
  holidays: string[];
  leaves: { from: string; to: string }[];
  loading: boolean;
}) {
  const { cells, used } = useMemo(() => {
    const first = new Date(year, month - 1, 1);
    const days = eachDayOfInterval({ start: first, end: endOfMonth(first) });
    const byDate = new Map<string, AttendanceLogEntry>();
    for (const e of entries) {
      const d = toDate(e.date);
      if (d) byDate.set(format(d, "yyyy-MM-dd"), e);
    }
    const offWeekdays = new Set<number>();
    for (const e of entries) {
      const d = toDate(e.date);
      if (d && e.status === "WEEK_OFF") offWeekdays.add(getDay(d));
    }
    const holidaySet = new Set(holidays.map((h) => toDate(h)).filter((d): d is Date => !!d).map((d) => format(d, "yyyy-MM-dd")));
    const leaveSet = new Set<string>();
    for (const l of leaves) {
      const a = toDate(l.from);
      const b = toDate(l.to) ?? a;
      if (!a || !b || b < a) continue;
      for (let d = startOfDay(a); d <= b; d = addDays(d, 1)) leaveSet.add(format(d, "yyyy-MM-dd"));
    }
    const today = new Date();
    const used = new Set<Kind>();
    const cells = days.map((d) => {
      const key = format(d, "yyyy-MM-dd");
      const e = byDate.get(key);
      let kind: Kind | "plain" = "plain";
      if (e) kind = statusKind(e.status);
      if (kind === "plain" || kind === "pending") {
        if (holidaySet.has(key)) kind = "holiday";
        else if (leaveSet.has(key)) kind = "leave";
        else if (offWeekdays.has(getDay(d))) kind = "off";
        else kind = "plain";
      }
      if (kind === "progress") kind = "plain";
      if (kind !== "plain") used.add(kind);
      return { d, key, kind, today: isSameDay(d, today), title: e?.status_display };
    });
    return { cells, used };
  }, [year, month, entries, holidays, leaves]);

  const lead = (getDay(new Date(year, month - 1, 1)) + 6) % 7; // Monday-first offset

  return (
    <Surface className="min-w-0 p-5 sm:p-7">
      <h2 className="mb-[18px] text-[15px] leading-[19px] font-semibold">{format(new Date(year, month - 1, 1), "MMMM yyyy")}</h2>
      <div className="grid grid-cols-7 gap-x-1.5 gap-y-2 sm:gap-x-2">
        {HEAD.map((h, i) => (
          <span key={i} className="pb-0 text-center text-xs leading-4 text-white/40">{h}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`pad-${i}`} />)}
        {cells.map((c) =>
          loading ? (
            <Skeleton key={c.key} className="h-10 rounded-xl" />
          ) : (
            <span
              key={c.key}
              title={c.title ?? undefined}
              className={cn(
                "grid h-10 place-items-center rounded-xl text-[13px] leading-[17px] font-medium tabular transition-colors",
                c.today ? CELL.today : CELL[c.kind as keyof typeof CELL] ?? CELL.plain,
              )}
            >
              {format(c.d, "d")}
            </span>
          ),
        )}
      </div>
      <div className="mt-[18px] flex flex-wrap items-center gap-x-4 gap-y-2">
        {LEGEND.filter((l) => l.always || used.has(l.kind)).map((l) => (
          <span key={l.kind} className="flex items-center gap-[7px] text-[13px] leading-[17px] text-white/60">
            <span className={cn("size-2.5 rounded-[3px]", l.dot)} />
            {l.label}
          </span>
        ))}
      </div>
    </Surface>
  );
}
