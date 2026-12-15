"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { motion } from "motion/react";
import { Coffee, DoorOpen, LogIn, PartyPopper, Timer, TriangleAlert } from "lucide-react";
import type { HomeResp } from "@/lib/api/types";
import { useAttendanceLog } from "@/lib/api/hooks";
import { dur, estimateLeave, shiftPlan } from "@/lib/shift";
import { cn } from "@/lib/utils";

const t12 = (d: Date) => format(d, "hh:mm a");

/** "You can leave at …" — first check-in + required work + breaks taken. Shown only after today's check-in. */
export function LeaveTimeCard({ home, updatedAt, loading }: { home?: HomeResp; updatedAt: number; loading: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  // Today's log gives the first check-in (home sends only the last two punches) and, on older
  // backends without shift rules, the shift times to estimate them from.
  const today = new Date();
  const log = useAttendanceLog(today.getMonth() + 1, today.getFullYear(), !!home);
  const t = log.data?.today;

  if (loading || !home) return null;

  const plan = shiftPlan(home, { start: t?.shift_start, end: t?.shift_end, name: t?.shift_name });
  const est = estimateLeave(home, plan, now, updatedAt, t?.check_in_iso);
  if (est.state === "not-started") return null;

  const pct = Math.min(100, (("worked" in est ? est.worked : 0) / Math.max(1, plan.requiredSeconds)) * 100);
  const done = "remaining" in est && est.remaining <= 0;

  let icon = <DoorOpen className="size-4" />;
  let tone = "from-primary/25 to-violet-900/10 text-violet-200";
  let eyebrow = "You can leave at";
  let headline: React.ReactNode = null;

  if (est.state === "working" && !done) {
    headline = <span className="tabular">{t12(est.leaveAt)}</span>;
  } else if (est.state === "working" && done) {
    icon = <PartyPopper className="size-4" />;
    tone = "from-success/25 to-emerald-900/10 text-emerald-200";
    eyebrow = "Hours complete";
    headline = "You can leave now";
  } else if (est.state === "out" && !done) {
    icon = <Coffee className="size-4" />;
    tone = "from-warning/25 to-orange-900/10 text-orange-200";
    eyebrow = "On a break · leave at";
    headline = est.leaveIfBackNow ? <span className="tabular">{t12(est.leaveIfBackNow)}</span> : null;
  } else if (est.state === "out" && done) {
    icon = <PartyPopper className="size-4" />;
    tone = "from-success/25 to-emerald-900/10 text-emerald-200";
    eyebrow = "Day complete";
    headline = `Worked ${dur(est.worked)}`;
  }

  const overBreak = "breakTaken" in est && est.breakTaken > plan.breakAllowance;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-card p-4 sm:p-5"
      aria-live="polite"
    >
      <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60", tone.split(" ").slice(0, 2).join(" "))} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase", tone.split(" ")[2])}>
            {icon} {eyebrow}
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{headline}</p>
        </div>
        <span className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold tabular ring-1 ring-white/10">{Math.floor(pct)}%</span>
      </div>

      <>
          <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Work done today">
            <motion.div
              className={cn("h-full rounded-full", done ? "bg-success" : "bg-gradient-to-r from-primary to-fuchsia-400")}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <dl className="relative mt-3 grid grid-cols-3 gap-2">
            <Mini icon={<LogIn className="size-3" />} label="Checked in" value={t12(est.firstIn)} />
            <Mini
              icon={<Coffee className="size-3" />}
              label="Break"
              value={dur(est.breakTaken)}
              note={`of ${dur(plan.breakAllowance)}`}
              warn={overBreak}
            />
            <Mini icon={<Timer className="size-3" />} label="Worked" value={dur(est.worked)} note={`of ${dur(plan.requiredSeconds)}`} />
          </dl>
          {overBreak && (
            <p className="relative mt-2 flex items-center gap-1.5 text-[11px] text-warning">
              <TriangleAlert className="size-3" /> Break is {dur(est.breakTaken - plan.breakAllowance)} over the allowed {dur(plan.breakAllowance)}.
            </p>
          )}
      </>
    </motion.section>
  );
}

function Mini({ icon, label, value, note, warn }: { icon: React.ReactNode; label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-xl bg-white/[0.04] px-2.5 py-2", warn && "bg-warning/10 ring-1 ring-warning/25")}>
      <dt className="flex items-center gap-1 text-[10px] tracking-wide text-muted-foreground uppercase">{icon}{label}</dt>
      <dd className={cn("mt-0.5 text-[13px] leading-tight font-semibold tabular", warn && "text-warning")}>
        {value}
        {note && <span className="block text-[10px] font-normal text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}
