"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "motion/react";
import { differenceInCalendarDays, format, isSameDay, startOfDay } from "date-fns";
import { Coffee, DoorOpen, LogIn, LogOut, MonitorSmartphone, Timer, Trash2, Wifi } from "lucide-react";
import { requestTitle } from "@/components/requests/format";
import type { AnyRequest, AttendanceLogEntry, AttendanceLogResp, HomeResp, Holiday, LeaveCard, Payslip, PaymentHistoryItem } from "@/lib/api/types";
import { SectionTitle, Pill, StatusPill, Surface } from "@/components/shared/page";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { dur, estimateLeave, shiftPlan } from "@/lib/shift";
import { money, toDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useNow } from "./use-now";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const t12 = (d: Date) => format(d, "h:mm a");
const Empty = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <p className={cn("tile grid flex-1 place-items-center px-4 py-6 text-center text-[13px] text-white/45", className)}>{children}</p>
);
const FootLink = ({ href, className, children = "View all" }: { href: string; className?: string; children?: React.ReactNode }) => (
  <Link href={href} className={cn("mt-auto self-start pt-4 text-[13px] leading-[17px] font-medium transition-colors hover:text-white", className)}>
    {children}
  </Link>
);

/* ---------------- Today's timeline ---------------- */
export type TimelineEvent = { type: "IN" | "OUT"; at: Date | null; time: string; iso: string | null; remote?: boolean };

/** Today's punches as single events: the attendance log has every pair, home only the last two. */
export function todayEvents(home?: HomeResp, entry?: AttendanceLogEntry): TimelineEvent[] {
  let ev: TimelineEvent[] = [];
  if (entry?.punches.length) {
    for (const p of entry.punches) {
      if (p.clock_in) ev.push({ type: "IN", at: toDate(p.clock_in_iso), time: p.clock_in, iso: p.clock_in_iso });
      if (p.clock_out) ev.push({ type: "OUT", at: toDate(p.clock_out_iso), time: p.clock_out, iso: p.clock_out_iso });
    }
  }
  if (!ev.length && home) {
    ev = home.punches.map((p) => ({ type: p.type, at: toDate(p.time_iso), time: p.time, iso: p.time_iso, remote: p.punch_mode === "REMOTE" }));
  }
  return ev.sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));
}

export function TimelineCard({
  events, loading, onDelete,
}: { events: TimelineEvent[]; loading: boolean; onDelete?: (e: TimelineEvent) => void }) {
  const shown = events.slice(-4);
  return (
    <Surface className="flex min-w-0 flex-col p-7 lg:h-[374px]">
      <SectionTitle title="Today's timeline" href="/attendance" className="mb-[18px]" />
      <div className="flex flex-1 flex-col gap-2.5">
        {loading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-[62px] rounded-2xl" />)}
        {!loading && shown.length === 0 && <Empty>No punches yet today.</Empty>}
        {shown.map((e, i) => {
          const isIn = e.type === "IN";
          return (
            <motion.div
              key={`${e.iso ?? e.time}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="tile flex h-[62px] shrink-0 items-center gap-3.5 px-3.5"
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-[11px]", isIn ? "bg-emerald-400/15 text-emerald-300" : "bg-red-400/15 text-red-400")}>
                {isIn ? <LogIn className="size-[17px]" strokeWidth={1.75} /> : <LogOut className="size-[17px]" strokeWidth={1.75} />}
              </span>
              <span className="text-base leading-5 font-semibold whitespace-nowrap tabular">{e.at ? t12(e.at) : e.time}</span>
              <span className="min-w-0 flex-1 truncate text-sm leading-[18px] text-white/70">
                {isIn ? "Check in" : "Check out"}
                {e.remote && <Wifi className="ml-1.5 inline size-3.5 text-blue-300" aria-label="Remote" />}
              </span>
              {onDelete && e.iso && (
                <button
                  type="button"
                  aria-label="Delete entry"
                  onClick={() => onDelete(e)}
                  className="grid size-[34px] shrink-0 place-items-center rounded-full border border-white/[0.08] text-white/60 transition-colors hover:border-red-400/30 hover:bg-red-400/15 hover:text-red-300"
                >
                  <Trash2 className="size-[15px]" strokeWidth={1.75} />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </Surface>
  );
}

/* ---------------- Upcoming leaves ---------------- */
export function UpcomingLeavesCard({ home, loading }: { home?: HomeResp; loading: boolean }) {
  const rows = [
    ...(home?.upcoming_leaves ?? []).map((l) => ({
      key: `l${l.id}`, from: l.from_date, title: l.leave_type, days: toNumber(l.total_leave_days), status: l.status === "REQUESTED" ? "Pending" : l.status, remote: false,
    })),
    ...(home?.upcoming_remote_work ?? []).map((r) => ({
      key: `r${r.id}`, from: r.start_date, title: "Remote work", days: toNumber(r.total_days), status: r.status as string, remote: true,
    })),
  ]
    .sort((a, b) => (toDate(a.from)?.getTime() ?? 0) - (toDate(b.from)?.getTime() ?? 0))
    .slice(0, 3);

  return (
    <Surface tint="pink" className="flex min-w-0 flex-col p-7 lg:h-[374px]">
      <SectionTitle title="Your upcoming leaves" href="/leave" />
      <div className="flex flex-1 flex-col gap-2.5">
        {loading && [0, 1].map((i) => <Skeleton key={i} className="h-[86px] rounded-2xl" />)}
        {!loading && rows.length === 0 && <Empty>No upcoming leave.</Empty>}
        {rows.map((r) => {
          const d = toDate(r.from);
          return (
            <Link key={r.key} href="/leave" className="tile flex h-[86px] shrink-0 items-center gap-3.5 px-3.5 transition-colors hover:bg-white/[0.06]">
              <span className={cn("flex h-14 w-[52px] shrink-0 flex-col items-center justify-center rounded-xl", r.remote ? "bg-blue-300/15" : "bg-pink-300/15")}>
                <span className="text-lg leading-[22px] font-semibold tabular">{d ? format(d, "d") : "--"}</span>
                <span className={cn("mt-0.5 text-[10px] leading-[13px] font-semibold tracking-[0.06em] uppercase", r.remote ? "text-blue-300" : "text-pink-300")}>
                  {d ? format(d, "MMM") : ""}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm leading-[18px] font-semibold">{r.title}</span>
                <span className="mt-1.5 block text-xs leading-[15px] text-white/50">
                  {r.days} {r.days === 1 ? "day" : "days"}
                </span>
              </span>
              <StatusPill status={r.status} />
            </Link>
          );
        })}
      </div>
    </Surface>
  );
}

/* ---------------- Hours worked ---------------- */
const WORKED_STATUSES = new Set(["PRESENT", "LATE", "HALF_DAY", "UNDER_TIME", "WEEK_OFF_WORK", "HOLIDAY_WORK", "PENDING"]);
const hoursOf = (v?: string | null) => {
  if (!v) return 0;
  const m = v.match(/^(\d+):(\d{2})/);
  return m ? Number(m[1]) + Number(m[2]) / 60 : toNumber(v);
};

export function HoursWorkedCard({
  entries, leaveDays, todaySeconds, requiredSeconds, loading,
}: {
  entries: AttendanceLogEntry[];
  /** "yyyy-MM-dd" days covered by a leave application (not rejected/cancelled). */
  leaveDays: Set<string>;
  todaySeconds: number;
  requiredSeconds: number;
  loading: boolean;
}) {
  const now = useNow(60_000);
  const target = requiredSeconds / 3600;
  const days = useMemo(() => {
    const today = now ? startOfDay(new Date(now)) : null;
    return entries
      .map((e) => ({ e, d: toDate(e.date) }))
      .filter((x): x is { e: AttendanceLogEntry; d: Date } => !!x.d && (!today || x.d <= today))
      .map((x) => {
        const isToday = !!today && isSameDay(x.d, today);
        const h = isToday ? Math.max(todaySeconds / 3600, hoursOf(x.e.worked_hours)) : hoursOf(x.e.worked_hours);
        // A leave day is a leave day even when the ERP left its status as PRESENT/PENDING.
        const onLeave = x.e.status === "ON_LEAVE" || (leaveDays.has(format(x.d, "yyyy-MM-dd")) && !(isToday && h > 0));
        return { ...x, isToday, h, onLeave };
      })
      .filter((x) => x.isToday || x.onLeave || (WORKED_STATUSES.has(x.e.status) && x.h > 0))
      .sort((a, b) => a.d.getTime() - b.d.getTime())
      .slice(-10)
      .map(({ e, d, isToday, h, onLeave }) => {
        const kind: Kind = onLeave
          ? "leave"
          : isToday ? "today" : e.status === "LATE" ? "late" : e.status === "HALF_DAY" || e.status === "UNDER_TIME" || h < target ? "short" : "ontime";
        const what = onLeave ? (h > 0 ? `Leave · ${dur(h * 3600)} worked` : "Leave") : `${dur(h * 3600)} · ${e.status_display}`;
        return { key: e.date, label: format(d, "d"), h, kind, title: `${e.date_display || format(d, "d MMM")}: ${what}` };
      });
  }, [entries, leaveDays, now, todaySeconds, target]);
  const scale = Math.max(target * 1.06, ...days.filter((d) => d.kind !== "leave").map((d) => d.h), 1);
  const hasLeave = days.some((d) => d.kind === "leave");
  const hasShort = days.some((d) => d.kind === "short");

  return (
    <Surface className="flex min-w-0 flex-col p-7 lg:h-[330px]">
      <div className="mb-[22px] flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] leading-[19px] font-semibold">Hours worked</h2>
          <p className="mt-1 text-[13px] leading-[17px] text-white/50">
            Last {days.length || 10} days · target {dur(requiredSeconds)}
          </p>
        </div>
        <Link href="/attendance" className="text-[13px] leading-[17px] font-medium text-violet-300 transition-colors hover:text-white">
          Attendance
        </Link>
      </div>
      <div className="relative mt-1.5 border-t border-white/[0.08] pt-1.5">
        {loading ? (
          <Skeleton className="h-[170px] rounded-xl" />
        ) : days.length === 0 ? (
          <Empty className="h-[170px]">No attendance this month yet.</Empty>
        ) : (
          <div className="grid h-[170px] grid-cols-10 gap-2.5">
            {days.map((d, i) => (
              <div key={d.key} className="flex min-w-0 flex-col items-center" title={d.title}>
                <div className="flex h-[148px] w-full items-end">
                  <motion.div
                    className={cn("w-full rounded-[10px]", BAR[d.kind])}
                    initial={{ height: 0 }}
                    // Leave bars stand at the target line so the day reads as covered, not as zero hours.
                    animate={{ height: `${d.kind === "leave" ? (target / scale) * 100 : Math.max(4, (Math.min(d.h, scale) / scale) * 100)}%` }}
                    transition={{ duration: 0.7, delay: i * 0.03, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <span className={cn("mt-2 text-[11px] leading-[14px] tabular", d.kind === "today" ? "font-semibold text-teal-300" : "text-white/45")}>{d.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-auto flex flex-wrap gap-x-[18px] gap-y-1 pt-4 text-[13px] leading-[17px] text-white/60">
        <Legend cls={BAR.ontime}>On time</Legend>
        <Legend cls={BAR.late}>Late</Legend>
        <Legend cls={BAR.today}>Today</Legend>
        {hasShort && <Legend cls={BAR.short}>Short</Legend>}
        {hasLeave && <Legend cls={BAR.leave}>Leave</Legend>}
      </div>
    </Surface>
  );
}
type Kind = "ontime" | "late" | "today" | "short" | "leave";
const BAR: Record<Kind, string> = {
  ontime: "bg-gradient-to-b from-violet-300 to-violet-500",
  late: "bg-gradient-to-b from-amber-200 to-amber-300",
  today: "bg-gradient-to-b from-teal-200 to-teal-400",
  short: "bg-gradient-to-b from-blue-200 to-blue-300",
  leave: "border border-dashed border-pink-300/70 bg-pink-300/15",
};
const Legend = ({ cls, children }: { cls: string; children: React.ReactNode }) => (
  <span className="flex items-center gap-[7px]">
    <span className={cn("size-2.5 rounded-[3px]", cls)} />
    {children}
  </span>
);

/* ---------------- Leave balance ---------------- */
const RING = ["#a78bfa", "#5eead4", "#f9a8d4", "#fcd34d"];

export function LeaveBalanceCard({ cards, loading }: { cards: LeaveCard[]; loading: boolean }) {
  const list = cards.filter((c) => c.leave_type).slice(0, 4);
  return (
    <Surface className="flex min-w-0 flex-col p-7 lg:h-[330px]">
      <SectionTitle title="Leave balance" action={<Link href="/leave" className="text-[13px] font-medium text-violet-300 hover:text-white">Details</Link>} className="mb-[20px]" />
      {loading ? (
        <div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[110px] rounded-2xl" />)}</div>
      ) : list.length === 0 ? (
        <Empty>{cards[0]?.message || "No leave types assigned."}</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {list.map((c, i) => {
            const total = toNumber(c.allocated);
            const left = toNumber(c.left);
            return (
              <div key={c.leave_type_id ?? i} className="tile flex h-[110px] min-w-0 items-center gap-3 px-4">
                <Ring value={total ? left / total : 0} color={RING[i % RING.length]} label={fmtNum(left)} />
                <div className="min-w-0">
                  <p className="truncate text-[13px] leading-[17px] font-semibold">{shortLeave(c.leave_type!)}</p>
                  <p className="mt-0.5 truncate text-xs leading-[15px] text-white/50">of {fmtNum(total)} days</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Surface>
  );
}
const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const shortLeave = (s: string) => s.replace(/\s+leave$/i, "");

function Ring({ value, color, label }: { value: number; color: string; label: string }) {
  const r = 21;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <span className="relative grid size-[50px] shrink-0 place-items-center">
      <svg viewBox="0 0 50 50" className="absolute inset-0 -rotate-90">
        <circle cx="25" cy="25" r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="5" />
        <motion.circle
          cx="25" cy="25" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="relative text-sm leading-[18px] font-semibold tabular">{label}</span>
    </span>
  );
}

/* ---------------- Requests ---------------- */
const REQ_LABEL: Record<AnyRequest["type"], string> = { attendance: "Attendance", delete_punch: "Delete punch", remote: "Remote work", advance_salary: "Advance" };

export function RequestsCard({ pending, loading }: { pending: AnyRequest[]; loading: boolean }) {
  return (
    <Surface tint="amber" className="flex min-w-0 flex-col p-7 lg:h-[330px]">
      <h2 className="text-[15px] leading-[19px] font-semibold">Requests</h2>
      <div className="mt-3.5 flex items-baseline gap-2">
        {loading ? <Skeleton className="h-14 w-10" /> : <span className="text-[56px] leading-[64px] font-semibold tracking-[-0.02em] text-amber-300 tabular">{pending.length}</span>}
        <span className="text-sm leading-[18px] text-white/60">pending</span>
      </div>
      <div className="mt-3.5 flex flex-col gap-2">
        {pending.slice(0, 2).map((r) => (
          <Link key={r.id} href="/requests" className="tile block px-3.5 py-3 transition-colors hover:bg-white/[0.06]">
            <span className="block truncate text-[13px] leading-[17px] font-semibold">
              {requestTitle(r)}
            </span>
            <span className="mt-0.5 block truncate text-xs leading-[15px] text-white/50">{REQ_LABEL[r.type]}</span>
          </Link>
        ))}
        {!loading && pending.length === 0 && <p className="text-[13px] text-white/45">Nothing waiting for approval.</p>}
      </div>
      <FootLink href="/requests" className="text-amber-300" />
    </Surface>
  );
}

/* ---------------- Latest payslip ---------------- */
export function PayslipCard({ slip, history, loading }: { slip?: Payslip; history: PaymentHistoryItem[]; loading: boolean }) {
  const bars = useMemo(() => {
    if (!slip) return [];
    const paid = new Map<string, number>();
    for (const h of history) {
      if (h.salary_type === "ADVANCE" || h.status === "CANCELLED") continue;
      const k = `${h.year}-${h.month}`;
      paid.set(k, (paid.get(k) ?? 0) + toNumber(h.payment_amount));
    }
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(slip.payroll_year, slip.payroll_month - 1 - (5 - i), 1);
      const k = `${d.getFullYear()}-${d.getMonth() + 1}`;
      const amt = i === 5 ? toNumber(slip.net_pay) : paid.get(k) ?? 0;
      return { k, label: MONTHS[d.getMonth()], amt, latest: i === 5 };
    });
  }, [slip, history]);
  const max = Math.max(1, ...bars.map((b) => b.amt));
  const credited = slip && (slip.status === "PAID" || slip.is_wage_paid);

  return (
    <Surface className="flex min-w-0 flex-col p-7 lg:h-[370px]">
      <div className="flex h-7 items-center justify-between gap-2">
        <h2 className="text-[15px] leading-[19px] font-semibold">Latest payslip</h2>
        {slip &&
          (credited ? (
            <Pill tone="success" className="h-7 px-3 text-xs">Credited</Pill>
          ) : (
            <StatusPill status={slip.is_estimated || slip.status === "ESTIMATED" ? "Estimated" : slip.status} className="h-7 px-3 text-xs" />
          ))}
      </div>
      {loading ? (
        <Skeleton className="mt-5 h-[200px] rounded-2xl" />
      ) : !slip ? (
        <Empty className="mt-5">No payslip yet.</Empty>
      ) : (
        <>
          <p className="mt-5 text-sm leading-[18px] text-white/55">
            {slip.month_name} {slip.payroll_year} net pay
          </p>
          <p className="mt-1 text-[34px] leading-[46px] font-semibold tracking-[-0.02em] tabular sm:text-[40px]">{money(slip.net_pay, { symbol: slip.currency_symbol || "₹" })}</p>
          <div className="mt-5 grid grid-cols-6 gap-2.5">
            {bars.map((b, i) => (
              <div key={b.k} className="flex min-w-0 flex-col items-center">
                <div className="flex h-[88px] w-full items-end">
                  <motion.div
                    title={b.amt ? money(b.amt) : "No payment"}
                    className={cn(
                      "w-full rounded-xl",
                      b.latest
                        ? "bg-gradient-to-b from-teal-200 to-teal-400 shadow-[0_8px_24px_-6px_rgb(45_212_191/0.5)]"
                        : "border border-white/[0.07] bg-white/[0.06]",
                    )}
                    initial={{ height: 0 }}
                    animate={{ height: `${b.amt ? Math.max(30, (b.amt / max) * 100) : 30}%` }}
                    transition={{ duration: 0.7, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <span className={cn("mt-2 text-[11px] leading-[14px]", b.latest ? "text-teal-300" : "text-white/45")}>{b.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <Button
        variant="pill"
        className="mt-auto h-[46px] w-full shrink-0 text-sm font-semibold"
        disabled={!slip}
        render={slip ? <Link href={`/salary/payslip?year=${slip.payroll_year}&month=${slip.payroll_month}`} /> : undefined}
        nativeButton={!slip}
      >
        View payslip
      </Button>
    </Surface>
  );
}

/* ---------------- Next holiday ---------------- */
export function NextHolidayCard({ holidays, loading }: { holidays: Pick<Holiday, "id" | "holiday_name" | "date">[]; loading: boolean }) {
  const now = useNow(60_000);
  const [next, ...rest] = holidays;
  const nd = toDate(next?.date);
  const days = nd && now ? differenceInCalendarDays(nd, new Date(now)) : null;
  const when = days === null ? "" : days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return (
    <Surface tint="teal" className="flex min-w-0 flex-col p-7 lg:h-[370px]">
      <h2 className="text-[15px] leading-[19px] font-semibold">Next holiday</h2>
      {loading ? (
        <Skeleton className="mt-4 h-[75px] rounded-xl" />
      ) : !next ? (
        <Empty className="mt-4">No upcoming holidays.</Empty>
      ) : (
        <div className="mt-4">
          <p className="text-[44px] leading-[52px] font-semibold tracking-[-0.02em] text-teal-300">{nd ? format(nd, "d MMM") : next.date}</p>
          <p className="mt-1 truncate text-[15px] leading-[19px] text-white/70">
            {next.holiday_name}
            {when && ` · ${when}`}
          </p>
        </div>
      )}
      {rest.length > 0 && (
        <ul className="mt-auto pt-6">
          {rest.slice(0, 3).map((h) => (
            <li key={h.id} className="flex h-[38px] items-center justify-between gap-3 border-t border-white/[0.07] text-[13px] leading-[17px] first:border-t-0 [&+&]:mt-1.5">
              <span className="truncate text-white/80">{h.holiday_name}</span>
              <span className="shrink-0 text-white/55 tabular">{toDate(h.date) ? format(toDate(h.date)!, "d MMM") : h.date}</span>
            </li>
          ))}
        </ul>
      )}
      <FootLink href="/holidays" className={cn("text-teal-300", rest.length > 0 && "mt-0")} />
    </Surface>
  );
}

/* ---------------- Your day (replaces "Who's out": no team-absence API for employees) ---------------- */
/**
 * Leave-time estimate as rows: first check-in + required work + breaks (lib/shift), plus work mode and
 * punch device state that the old hero showed.
 */
export function YourDayCard({
  home, today, updatedAt, loading,
}: { home?: HomeResp; today?: AttendanceLogResp["today"]; updatedAt: number; loading: boolean }) {
  const now = useNow(15_000);
  const plan = shiftPlan(home, { start: today?.shift_start, end: today?.shift_end, name: today?.shift_name });
  const est = home && now ? estimateLeave(home, plan, now, updatedAt, today?.check_in_iso) : null;
  const started = est && est.state !== "not-started";
  const worked = started ? est.worked : 0;
  const breakTaken = started ? est.breakTaken : 0;
  const done = started && est.remaining <= 0;
  const leaveAt = est?.state === "working" ? est.leaveAt : est?.state === "out" ? est.leaveIfBackNow : null;
  const overBreak = breakTaken > plan.breakAllowance;
  const pct = Math.min(100, Math.floor((worked / Math.max(1, plan.requiredSeconds)) * 100));

  const rows: { icon: React.ReactNode; tone: string; title: string; sub: string; pill: React.ReactNode }[] = [
    {
      icon: <DoorOpen className="size-[18px]" strokeWidth={1.75} />,
      tone: done ? "bg-teal-300/15 text-teal-300" : "bg-violet-400/20 text-violet-300",
      title: !started ? "Leave time" : done ? (est.state === "working" ? "Hours complete" : "Day complete") : est.state === "out" ? "On a break" : "You can leave at",
      sub: !started ? "Shown after your first check-in" : done ? "You can leave now" : est.state === "out" ? "Leave time if you're back now" : "Check-in + work + breaks",
      pill: <Pill tone={done ? "success" : "primary"} className="h-7 px-3 text-xs tabular">{done ? "Now" : leaveAt ? t12(leaveAt) : "—"}</Pill>,
    },
    {
      icon: <Timer className="size-[18px]" strokeWidth={1.75} />,
      tone: "bg-teal-300/15 text-teal-300",
      title: `Worked ${dur(worked)}`,
      sub: `of ${dur(plan.requiredSeconds)} required${plan.estimated ? " (est.)" : ""}`,
      pill: <Pill tone={done ? "success" : "muted"} className="h-7 px-3 text-xs tabular">{pct}%</Pill>,
    },
    {
      icon: <Coffee className="size-[18px]" strokeWidth={1.75} />,
      tone: overBreak ? "bg-amber-300/15 text-amber-300" : "bg-pink-300/15 text-pink-300",
      title: `Break ${dur(breakTaken)}`,
      sub: overBreak ? `${dur(breakTaken - plan.breakAllowance)} over the allowed ${dur(plan.breakAllowance)}` : `of ${dur(plan.breakAllowance)} allowed`,
      pill: <Pill tone={overBreak ? "warning" : "muted"} className="h-7 px-3 text-xs">{overBreak ? "Over" : "OK"}</Pill>,
    },
    {
      icon: home?.is_remote_today ? <Wifi className="size-[18px]" strokeWidth={1.75} /> : <MonitorSmartphone className="size-[18px]" strokeWidth={1.75} />,
      tone: "bg-blue-300/15 text-blue-300",
      title: home?.work_mode || "Work mode",
      sub: home?.device_last_communicated ? `Device synced ${home.device_last_communicated}` : home?.today_status_text || "—",
      pill:
        home?.device_status == null ? (
          <Pill className="h-7 px-3 text-xs">{home?.is_remote_today ? "Remote" : "Office"}</Pill>
        ) : (
          <Pill tone={home.device_status ? "success" : "danger"} className="h-7 px-3 text-xs">{home.device_status ? "Online" : "Offline"}</Pill>
        ),
    },
  ];

  return (
    <Surface className="flex min-w-0 flex-col p-7 lg:h-[370px]">
      <SectionTitle title="Your day" action={plan.name ? <span className="truncate text-[13px] text-white/50">{plan.name}</span> : undefined} />
      <div className="flex flex-col gap-4" aria-live="polite">
        {loading
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[42px] rounded-xl" />)
          : rows.map((r) => (
              <div key={r.title} className="flex h-[42px] items-center gap-3">
                <span className={cn("grid size-[42px] shrink-0 place-items-center rounded-full", r.tone)}>{r.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm leading-[18px] font-semibold">{r.title}</span>
                  <span className="mt-0.5 block truncate text-xs leading-[15px] text-white/50">{r.sub}</span>
                </span>
                {r.pill}
              </div>
            ))}
      </div>
    </Surface>
  );
}
