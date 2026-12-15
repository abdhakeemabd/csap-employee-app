"use client";

import { motion } from "motion/react";
import { Plus } from "lucide-react";
import type { AttendanceLogResp } from "@/lib/api/types";
import type { LeaveEstimate, ShiftPlan } from "@/lib/shift";
import { dur } from "@/lib/shift";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { clock12 } from "./utils";

type Today = AttendanceLogResp["today"];

const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

/** Seconds since midnight today for an "HH:mm" string. */
function atToday(hm: string | null, now: number) {
  if (!hm) return null;
  const [h, m] = hm.split(":").map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/** Purple hero: "Time left until check-out" with progress ring, live countdown and today's tiles. */
export function CheckoutHero({
  today, plan, est, now, loading, checkOutText, canPunch, onPunch,
}: {
  today?: Today;
  plan: ShiftPlan | null;
  est: LeaveEstimate | null;
  now: number;
  loading: boolean;
  checkOutText: string | null;
  canPunch: boolean;
  onPunch: () => void;
}) {
  const started = !!est && est.state !== "not-started";
  const worked = est && "worked" in est ? est.worked : 0;
  const remaining = est && "remaining" in est ? est.remaining : null;
  const overtime = est?.state === "working" && remaining === 0 ? est.overtime : 0;
  const required = plan?.requiredSeconds ?? 0;
  const pct = required > 0 ? Math.min(100, Math.floor((worked / required) * 100)) : 0;

  // "N% of shift": how far the clock is through today's scheduled shift window.
  let shiftPct: number | null = null;
  const sStart = atToday(plan?.start ?? null, now);
  let sEnd = atToday(plan?.end ?? null, now);
  if (sStart !== null && sEnd !== null) {
    if (sEnd <= sStart) sEnd += 24 * 3600_000;
    shiftPct = Math.round(Math.min(1, Math.max(0, (now - sStart) / (sEnd - sStart))) * 100);
  }

  const countdown = overtime > 0 ? overtime : remaining;
  const title = overtime > 0 ? "Overtime today" : remaining === 0 ? "Shift hours complete" : "Time left until check-out";

  const checkIn = clock12(today?.check_in);
  const checkOut = clock12(checkOutText);
  const shiftEnd = clock12(today?.shift_end);
  const remote = today?.is_remote || /remote/i.test(today?.work_mode ?? "");

  let footer: string;
  if (!today) footer = "";
  else if (!started) footer = today.shift_display ? `Not checked in yet · shift ${today.shift_display}` : "Not checked in yet";
  else {
    const parts = [checkIn ? `Checked in at ${checkIn}` : "Checked in"];
    if (est?.state === "out" && checkOut) parts.push(`checked out at ${checkOut}`);
    if (shiftEnd) parts.push(`shift ends ${shiftEnd}`);
    if (est && "breakTaken" in est && est.breakTaken >= 60) parts.push(`${dur(est.breakTaken)} break`);
    footer = parts.join(" · ");
  }

  const r = 47;
  const c = 2 * Math.PI * r;

  return (
    <section className="relative min-w-0 overflow-hidden rounded-[28px] border border-white/[0.08] bg-[linear-gradient(155deg,#4a2387_0%,#2d1856_38%,#1e1238_70%,#161021_100%)] p-5 sm:p-7">
      <div className="pointer-events-none absolute -top-40 right-[-120px] size-[400px] rounded-full bg-[radial-gradient(closest-side,rgb(167_139_250/0.22),transparent)]" />
      <div className="relative flex items-center justify-between gap-3">
        <h2 className="text-[15px] leading-[19px] font-semibold">{title}</h2>
        {shiftPct !== null && <p className="text-[13px] leading-[17px] text-white/60 tabular">{shiftPct}% of shift</p>}
      </div>

      {loading ? (
        <Skeleton className="relative mt-5 h-[260px] rounded-2xl bg-white/[0.06]" />
      ) : (
        <>
          <div className="relative mt-5 flex items-center gap-4 sm:gap-[22px]">
            <div className="relative size-[88px] shrink-0 sm:size-[104px]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Shift hours worked">
              <svg viewBox="0 0 104 104" className="size-full -rotate-90">
                <circle cx="52" cy="52" r={r} fill="none" stroke="rgb(255 255 255 / 0.28)" strokeWidth="10" />
                <motion.circle
                  cx="52" cy="52" r={r} fill="none" stroke="#c4b5fd" strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={c}
                  initial={{ strokeDashoffset: c }}
                  animate={{ strokeDashoffset: c * (1 - pct / 100) }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
                <circle cx="52" cy="52" r="42" fill="rgb(12 8 22 / 0.55)" />
              </svg>
              <span className="absolute inset-0 grid place-items-center text-xl leading-[31px] font-semibold tabular sm:text-2xl">{pct}%</span>
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 sm:gap-2.5">
              {[
                { v: countdown === null ? "--" : pad(countdown / 3600), l: "hours" },
                { v: countdown === null ? "--" : pad((countdown % 3600) / 60), l: "minutes" },
                { v: countdown === null ? "--" : pad(countdown % 60), l: "seconds" },
              ].map((t) => (
                <div key={t.l} className="min-w-0 text-center">
                  <div className="grid h-[64px] place-items-center rounded-2xl bg-[rgb(10_4_24/0.32)] sm:h-[76px]">
                    <span className="text-[34px] leading-none font-semibold tracking-[-0.02em] tabular sm:text-[44px]">{t.v}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-[15px] text-white/55">{t.l}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-2.5">
            <InfoTile label="Check in" value={checkIn ?? "—"} />
            <InfoTile label={today?.is_working && checkOut ? "Last check out" : "Check out"} value={checkOut ?? "—"} />
            <InfoTile
              label="Mode"
              value={
                today?.work_mode ? (
                  <span className="flex items-center gap-[7px]">
                    <span className={cn("size-2 shrink-0 rounded-full", remote ? "bg-blue-300" : "bg-teal-300")} />
                    <span className="truncate">{today.work_mode}</span>
                  </span>
                ) : (
                  "—"
                )
              }
            />
          </div>

          <div className="relative mt-5 flex min-h-12 flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 text-[13px] leading-[17px] text-white/70">{footer}</p>
            {canPunch && (
              <Button variant="violet" size="xl" onClick={onPunch} className="px-6">
                <Plus /> Punch request
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/[0.07] bg-[rgb(10_4_24/0.28)] px-3 py-[13px] sm:px-[15px]">
      <p className="truncate text-xs leading-[15px] text-white/60">{label}</p>
      <div className="mt-[3px] truncate text-[15px] leading-[23px] font-semibold tabular sm:text-lg">{value}</div>
    </div>
  );
}
