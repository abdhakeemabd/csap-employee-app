"use client";

import { motion } from "motion/react";
import { format } from "date-fns";
import type { AttendanceLogEntry, AttendanceLogResp, HomeResp } from "@/lib/api/types";
import { dur, shiftPlan } from "@/lib/shift";
import { toDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FlipTile } from "@/components/shared/flip-tile";
import { useSecondTick } from "@/lib/use-second-tick";

const t12 = (d: Date) => format(d, "h:mm a");
/** "09:00" → "9:00 AM" */
const hm12 = (v: string | null) => {
  const d = v ? toDate(`2000-01-01T${v}`) : null;
  return d ? t12(d) : null;
};
/** "05:30 PM" / "5:30 pm" → "5:30 PM"; null for "--:--" or empty. */
const clock12 = (v?: string | null) => {
  const m = v?.match(/(\d{1,2}):(\d{2})\s?([AP]M)/i);
  return m ? `${Number(m[1])}:${m[2]} ${m[3].toUpperCase()}` : null;
};

/** Most recent check-out on a day before `todayDate` (YYYY-MM-DD), as "6:32 PM" plus a short day label. */
function lastOutBefore(entries: AttendanceLogEntry[] | undefined, todayDate?: string) {
  const cutoff = todayDate ?? format(new Date(), "yyyy-MM-dd");
  const past = (entries ?? []).filter((e) => e.date < cutoff).sort((a, b) => b.date.localeCompare(a.date));
  for (const e of past) {
    const iso = e.punches.map((p) => toDate(p.clock_out_iso)).filter((v): v is Date => !!v).sort((a, b) => b.getTime() - a.getTime())[0];
    const text = iso ? t12(iso) : clock12(e.last_out);
    const day = toDate(e.date);
    if (text) return { text, day: day ? format(day, "EEE d MMM") : e.date_display };
  }
  return null;
}

/**
 * Figma hero (508×374): status pill, shift line, flip-clock of time worked today and three glass stat tiles.
 * `today` is the attendance log's today block (first check-in, shift fallback, status).
 */
export function HeroCard({
  data, today, entries, branch, updatedAt, loading,
}: {
  data?: HomeResp; today?: AttendanceLogResp["today"]; entries?: AttendanceLogEntry[];
  branch?: string | null; updatedAt: number; loading: boolean;
}) {
  const now = useSecondTick(updatedAt);
  const running = !!data?.is_currently_in;
  const worked = (data?.total_worked_seconds ?? 0) + (running && now ? Math.max(0, (now - updatedAt) / 1000) : 0);

  const plan = shiftPlan(data, { start: today?.shift_start, end: today?.shift_end, name: today?.shift_name });
  const shiftLine = [
    plan.name ?? today?.shift_display,
    plan.start && plan.end ? `${hm12(plan.start)} – ${hm12(plan.end)}` : null,
    branch ?? data?.work_mode,
  ].filter(Boolean).join(" · ");

  const firstIn = toDate(today?.check_in_iso) ?? toDate([...(data?.punches ?? [])].reverse().find((p) => p.type === "IN")?.time_iso);
  // Last check-out, shown even while checked in again: today's latest OUT (punches, the log's check_out,
  // or the latest punch), else the most recent earlier day's last out from the attendance log.
  const outPunches = (data?.punches ?? []).filter((p) => p.type === "OUT");
  const todayOutAt = outPunches.map((p) => toDate(p.time_iso)).filter((v): v is Date => !!v).sort((a, b) => b.getTime() - a.getTime())[0]
    ?? toDate(today?.check_out_iso)
    ?? (data?.latest_punch?.type === "OUT" ? toDate(data.latest_punch.time_iso) : null);
  const todayOutText = todayOutAt ? t12(todayOutAt)
    : clock12(today?.check_out) ?? (data?.latest_punch?.type === "OUT" ? clock12(data.latest_punch.time) : null);
  const prevOut = todayOutText ? null : lastOutBefore(entries, today?.date);
  const lastOutText = todayOutText ?? prevOut?.text ?? null;
  const lastOutLabel = prevOut ? `Last out · ${prevOut.day}` : "Checked out";

  const st = today?.status;
  const punctual = st === "LATE" ? "late" : st === "PRESENT" ? "on time" : today?.status_display?.toLowerCase();
  const status = running ? "Checked in" : data?.latest_punch ? "Checked out" : "Not checked in";

  // Flip timer = time worked today (live while checked in), not the wall clock.
  const ready = !!now && !loading;
  const secs = Math.floor(worked);
  const pad = (n: number) => String(n).padStart(2, "0");
  // Before the first tick or while loading, the tiles read 00 rather than placeholders.
  const hh = ready ? pad(Math.floor(secs / 3600)) : "00";
  const mm = ready ? pad(Math.floor((secs % 3600) / 60)) : "00";
  const ss = ready ? pad(secs % 60) : "00";

  return (
    <motion.section
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="bg-hero relative flex min-w-0 flex-col overflow-hidden rounded-[28px] p-5 text-white shadow-[0_24px_60px_-20px_rgb(124_58_237/0.7)] sm:p-7 lg:h-[374px]"
    >
      <div aria-hidden className="pointer-events-none absolute top-[194px] left-[152px] size-[360px] rounded-full bg-fuchsia-300/20 blur-3xl" />

      <div className="relative">
        <span className="inline-flex h-[34px] items-center gap-2 rounded-full bg-white/15 px-3.5 text-[13px] font-medium ring-1 ring-white/15 backdrop-blur">
          <span className="relative flex size-2">
            {running && <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal-300 opacity-75" />}
            <span className={cn("relative inline-flex size-2 rounded-full", running ? "bg-teal-300" : "bg-white/50")} />
          </span>
          {loading ? "Loading…" : punctual && data?.latest_punch ? `${status} · ${punctual}` : status}
        </span>
        <p className="mt-2.5 truncate text-sm leading-[18px] text-white/80">{shiftLine || " "}</p>
      </div>

      <div className="relative mt-6 grid grid-cols-3 gap-3" aria-label={ready ? `Worked ${hh} hours ${mm} minutes ${ss} seconds` : undefined} role="timer">
        <FlipUnit value={hh} label="hours" />
        <FlipUnit value={mm} label="minutes" colon />
        <FlipUnit value={ss} label="seconds" colon />
      </div>

      <dl className="relative mt-auto grid grid-cols-3 gap-3 pt-6">
        <Stat label="Checked in" value={loading ? null : firstIn ? t12(firstIn) : clock12(today?.check_in) ?? "—"} />
        <Stat label="Worked" value={loading ? null : dur(worked)} />
        <Stat label={lastOutLabel} value={loading ? null : lastOutText ?? "—"} />
      </dl>
    </motion.section>
  );
}

/** 124×104 dark flip tile split in two halves, hinge line, side nubs; colon dots sit in the gap before it. */
function FlipUnit({ value, label, colon }: { value: string; label: string; colon?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="relative">
      {colon && (
        <span aria-hidden className="absolute inset-y-0 -left-[9px] flex w-1.5 flex-col items-center justify-center gap-3.5">
          <span className="size-1.5 rounded-full bg-white/80" />
          <span className="size-1.5 rounded-full bg-white/80" />
        </span>
      )}
      <FlipTile value={value} variant="hero" />
      </div>
      <p className="mt-3 text-center text-[11px] leading-[17px] font-semibold tracking-[0.06em] text-white/85 uppercase sm:text-[13px]">{label}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/10 px-3 py-3.5 ring-1 ring-white/15 backdrop-blur">
      <dt className="truncate text-xs leading-[15px] text-white/70">{label}</dt>
      <dd className="mt-1 truncate text-base leading-6 font-semibold tabular sm:text-[19px]">
        {value ?? <Skeleton className="h-5 w-16 bg-white/20" />}
      </dd>
    </div>
  );
}
