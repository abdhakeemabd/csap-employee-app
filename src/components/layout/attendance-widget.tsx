"use client";

import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { format } from "date-fns";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { ChevronDown, ChevronUp, LogIn, LogOut, Maximize2, Minimize2, X } from "lucide-react";
import type { AttendanceLogResp, HomeResp } from "@/lib/api/types";
import { useAttendanceLog, useHome } from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth";
import { hhmmss, toDate } from "@/lib/format";
import { dur, estimateLeave, shiftPlan } from "@/lib/shift";
import { cn } from "@/lib/utils";
import { useSecondTick } from "@/lib/use-second-tick";
import { FlipTile } from "@/components/shared/flip-tile";

/* ------------------------------------------------------------------ */
/* Preference store: the profile toggle and the widget share it.       */
/* ------------------------------------------------------------------ */

const KEY_ON = "csap.attendance-widget.on";
const KEY_MODE = "csap.attendance-widget.mode";
const EVENT = "csap:attendance-widget";

export type WidgetMode = "collapsed" | "expanded" | "mini";

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY_ON || e.key === KEY_MODE) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, cb);
  };
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage full or blocked: the change still applies until reload */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Whether the floating attendance widget is on (localStorage, synced across tabs and components). */
export function useAttendanceWidget() {
  const on = useSyncExternalStore(subscribe, () => read(KEY_ON) === "1", () => false);
  const setOn = useCallback((v: boolean) => write(KEY_ON, v ? "1" : "0"), []);
  return [on, setOn] as const;
}

function useWidgetMode() {
  const raw = useSyncExternalStore(subscribe, () => read(KEY_MODE), () => null);
  const mode: WidgetMode = raw === "expanded" || raw === "mini" ? raw : "collapsed";
  const setMode = useCallback((m: WidgetMode) => write(KEY_MODE, m), []);
  return [mode, setMode] as const;
}

/* ------------------------------------------------------------------ */
/* Widget                                                              */
/* ------------------------------------------------------------------ */

/** Floating attendance timer (Figma widget). Employees only, when turned on from the profile. */
export function AttendanceWidget() {
  const { session } = useAuth();
  const [on] = useAttendanceWidget();
  if (session?.active_role !== "EMPLOYEE" || !session.session_data.employee_id || !on) return null;
  return <WidgetCard />;
}

const t12 = (d: Date) => format(d, "h:mm a");

type PunchRow = { type: "IN" | "OUT"; at: Date; note: string | null };

function WidgetCard() {
  const [, setOn] = useAttendanceWidget();
  const [mode, setMode] = useWidgetMode();
  const home = useHome();
  const today = new Date();
  const log = useAttendanceLog(today.getMonth() + 1, today.getFullYear(), !!home.data);
  const data = home.data;
  const t = log.data?.today;

  const now = useSecondTick(home.dataUpdatedAt, Date.now);

  const bounds = useRef<HTMLDivElement>(null);
  const drag = useDragControls();

  const plan = shiftPlan(data, { start: t?.shift_start, end: t?.shift_end, name: t?.shift_name });
  const est = data ? estimateLeave(data, plan, now, home.dataUpdatedAt, t?.check_in_iso) : ({ state: "not-started" } as const);
  const running = !!data?.is_currently_in;
  const worked = est.state === "not-started"
    ? (data?.total_worked_seconds ?? 0)
    : est.worked;
  const done = worked >= plan.requiredSeconds && est.state !== "not-started";
  const pct = Math.min(100, (worked / Math.max(1, plan.requiredSeconds)) * 100);

  const punches = useMemo(() => todaysPunches(data, log.data), [data, log.data]);
  const lastIn = [...punches].reverse().find((p) => p.type === "IN")?.at ?? toDate(data?.latest_punch?.time_iso);
  const lastOut = [...punches].reverse().find((p) => p.type === "OUT")?.at
    ?? (data?.latest_punch?.type === "OUT" ? toDate(data.latest_punch.time_iso) : null);

  const reqHours = plan.requiredSeconds / 3600;
  const reqLabel = dur(plan.requiredSeconds);
  let status = home.isLoading ? "Loading…" : "Not checked in";
  let dot = "bg-white/40";
  if (est.state !== "not-started") {
    if (done) {
      status = Number.isInteger(reqHours) ? `${reqHours} hours complete` : `${reqLabel} complete`;
      dot = "bg-emerald-400";
    } else if (running) {
      status = lastIn ? `Checked in · ${t12(lastIn)}` : "Checked in";
      dot = "bg-emerald-400";
    } else {
      status = lastOut ? `Checked out · ${t12(lastOut)}` : "Checked out";
      dot = "bg-amber-300";
    }
  }

  // When the required hours are (or will be) reached.
  let targetAt: Date | null = null;
  if (est.state === "working") targetAt = est.remaining > 0 ? est.leaveAt : new Date(now - est.overtime * 1000);
  else if (est.state === "out") targetAt = est.remaining > 0 ? est.leaveIfBackNow : lastOut ? new Date(lastOut.getTime() - (est.worked - plan.requiredSeconds) * 1000) : null;

  const [h, m, s] = hhmmss(worked).split(":");
  const mini = mode === "mini";
  const expanded = mode === "expanded";

  return (
    <div ref={bounds} className="pointer-events-none fixed inset-x-2 top-2 bottom-2 z-40">
      <motion.section
        drag
        dragControls={drag}
        dragListener={false}
        dragMomentum={false}
        dragElastic={0}
        dragConstraints={bounds}
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Attendance timer"
        className={cn(
          "pointer-events-auto absolute top-[72px] right-2 overflow-hidden rounded-[20px] border border-white/10 text-white lg:top-[243px] lg:right-[22px]",
          "bg-[#17131f] shadow-[0_24px_60px_-12px_rgb(0_0_0/0.75)]",
          mini ? "w-[260px] sm:w-[480px]" : "w-[300px]",
        )}
      >
        {mini ? (
          <MiniBar
            date={format(now, "EEEE, d MMMM")}
            status={status}
            dot={dot}
            h={h} m={m} s={s}
            pct={pct}
            target={targetAt ? { label: `${reqLabel} at`, time: t12(targetAt) } : null}
            onDragStart={(e) => drag.start(e)}
            onExpand={() => setMode("collapsed")}
            onHide={() => setOn(false)}
          />
        ) : (
          /* Clock */ <div
            onPointerDown={(e) => {
              if ((e.target as Element).closest("button")) return;
              drag.start(e);
            }}
            className="cursor-grab touch-none bg-[linear-gradient(160deg,rgb(109_74_190/0.55),rgb(64_42_118/0.45)_60%,rgb(46_32_84/0.5))] px-4 pt-4 pb-3.5 active:cursor-grabbing"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] leading-[17px] font-semibold">{format(now, "EEEE, d MMMM")}</p>
                <p className="mt-[3px] flex items-center gap-[7px] text-[12px] leading-[15px] text-white/70">
                  <span className={cn("size-[7px] shrink-0 rounded-full", dot)} />
                  <span className="truncate">{status}</span>
                </p>
              </div>
              <div className="mt-[3.5px] flex shrink-0 gap-1">
                <IconBtn label="Small view" onClick={() => setMode("mini")}><Minimize2 /></IconBtn>
                <IconBtn label={expanded ? "Collapse widget" : "Expand widget"} onClick={() => setMode(expanded ? "collapsed" : "expanded")}>
                  {expanded ? <ChevronUp /> : <ChevronDown />}
                </IconBtn>
                <IconBtn label="Hide widget" onClick={() => setOn(false)}><X /></IconBtn>
              </div>
            </div>

            <div className="mt-3 flex items-start justify-between" role="timer" aria-label={`Worked ${h} hours ${m} minutes`}>
              <FlipUnit v={h} label="Hours" />
              <Dots />
              <FlipUnit v={m} label="Minutes" />
              <Dots />
              <FlipUnit v={s} label="Seconds" />
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Work done today">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-violet-300 to-pink-200"
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>
        )}

        {!mini && (
          <dl className="grid grid-cols-3 divide-x divide-white/[0.06] border-t border-white/[0.06]">
            <Cell label="Check in" value={est.state !== "not-started" ? t12(est.firstIn) : "—"} className="text-emerald-400" />
            <Cell label="Check out" value={lastOut && !running ? t12(lastOut) : "—"} className="text-red-300" />
            <Cell label={`${reqLabel} at`} value={targetAt ? t12(targetAt) : "—"} className="text-violet-200" />
          </dl>
        )}

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden border-t border-white/[0.06]"
            >
              <div className="px-4 pt-3.5 pb-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] leading-[17px] font-semibold">Today&apos;s punches</p>
                  <p className="text-[12px] leading-[15px] text-white/50 tabular">{hm(worked)} worked</p>
                </div>
                {punches.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-white/50">{log.isLoading || home.isLoading ? "Loading…" : "No punches yet today."}</p>
                ) : (
                  <ul className="mt-2.5 max-h-[190px] space-y-2.5 overflow-y-auto pr-0.5 [scrollbar-width:thin]">
                    {punches.map((p, i) => (
                      <li key={`${p.type}-${p.at.getTime()}-${i}`} className="flex h-7 items-center gap-3">
                        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", p.type === "IN" ? "bg-emerald-400/15 text-emerald-400" : "bg-red-400/15 text-red-300")}>
                          {p.type === "IN" ? <LogIn className="size-[13px]" strokeWidth={2} /> : <LogOut className="size-[13px]" strokeWidth={2} />}
                        </span>
                        <span className="text-sm leading-[18px] font-semibold whitespace-nowrap tabular">{t12(p.at)}</span>
                        <span className="min-w-0 flex-1 truncate text-[13px] leading-[17px] text-white/60">{p.type === "IN" ? "Check in" : "Check out"}</span>
                        {p.note && <span className="shrink-0 text-[11px] leading-[14px] text-white/40">{p.note}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </div>
  );
}

/** Today's punches, oldest first, from the attendance log (home only sends the last two). */
function todaysPunches(home?: HomeResp, log?: AttendanceLogResp): PunchRow[] {
  const day = log?.today?.date;
  const entry = day ? log?.attendance_log.entries.find((e) => e.date === day) : undefined;
  let rows: { type: "IN" | "OUT"; at: Date }[] = [];
  if (entry && entry.punches.length) {
    for (const p of entry.punches) {
      const a = toDate(p.clock_in_iso);
      const b = toDate(p.clock_out_iso);
      if (a) rows.push({ type: "IN", at: a });
      if (b) rows.push({ type: "OUT", at: b });
    }
  } else if (home) {
    rows = home.punches
      .map((p) => ({ type: p.type, at: toDate(p.time_iso) }))
      .filter((p): p is { type: "IN" | "OUT"; at: Date } => !!p.at);
  }
  rows.sort((a, b) => a.at.getTime() - b.at.getTime());
  const mode = entry?.work_mode || home?.work_mode || null;
  return rows.map((r, i) => {
    const prev = rows[i - 1];
    const next = rows[i + 1];
    let note: string | null = null;
    if (r.type === "IN" && prev?.type === "OUT") note = `${dur((r.at.getTime() - prev.at.getTime()) / 1000)} break`;
    else if (r.type === "IN" && i === 0) note = mode;
    else if (r.type === "OUT" && next?.type === "IN") note = "Break";
    return { ...r, note };
  });
}

/** 29100 -> "8h 05m" */
function hm(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

/**
 * Small view. sm+: one row (date, status and target pill | flip clock | buttons) with a thin progress
 * line on the bottom edge. Phones: date and status with the buttons beside them, flip clock below.
 */
function MiniBar({
  date, status, dot, h, m, s, pct, target, onDragStart, onExpand, onHide,
}: {
  date: string; status: string; dot: string; h: string; m: string; s: string; pct: number;
  target: { label: string; time: string } | null;
  onDragStart: (e: React.PointerEvent) => void; onExpand: () => void; onHide: () => void;
}) {
  return (
    <div
      onPointerDown={(e) => {
        if ((e.target as Element).closest("button")) return;
        onDragStart(e);
      }}
      className="relative flex cursor-grab touch-none flex-col bg-[linear-gradient(160deg,rgb(109_74_190/0.55),rgb(64_42_118/0.45)_60%,rgb(46_32_84/0.5))] px-4 pt-3.5 pb-3.5 active:cursor-grabbing sm:flex-row sm:items-center sm:gap-4 sm:py-3"
    >
      <div className="flex items-start justify-between gap-2 sm:min-w-0 sm:flex-1">
        <div className="min-w-0">
          <p className="truncate text-[13px] leading-[17px] font-semibold">{date}</p>
          <p className="mt-[3px] flex items-center gap-[7px] text-[12px] leading-[15px] text-white/70">
            <span className={cn("size-[7px] shrink-0 rounded-full", dot)} />
            <span className="truncate">{status}</span>
          </p>
          {target && (
            <p className="mt-2 hidden h-7 max-w-full items-center gap-1.5 rounded-full bg-violet-500/35 px-3 ring-1 ring-violet-400/60 sm:inline-flex">
              <span className="text-[11px] leading-[14px] text-white/60">{target.label}</span>
              <span className="truncate text-[14px] leading-[18px] font-semibold tabular">{target.time}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1 sm:hidden">
          <IconBtn label="Show full widget" onClick={onExpand}><Maximize2 /></IconBtn>
          <IconBtn label="Hide widget" onClick={onHide}><X /></IconBtn>
        </div>
      </div>

      <div className="mt-3 flex shrink-0 items-start justify-between sm:mt-0 sm:gap-0.5" role="timer" aria-label={`Worked ${h} hours ${m} minutes`}>
        <FlipUnit v={h} label="Hours" />
        <Dots />
        <FlipUnit v={m} label="Minutes" />
        <Dots />
        <FlipUnit v={s} label="Seconds" />
      </div>

      <div className="hidden shrink-0 gap-1.5 self-center sm:flex">
        <IconBtn label="Show full widget" onClick={onExpand}><Maximize2 /></IconBtn>
        <IconBtn label="Hide widget" onClick={onHide}><X /></IconBtn>
      </div>

      <div
        className="absolute inset-x-0 bottom-0 hidden h-[3px] bg-white/10 sm:block"
        role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Work done today"
      >
        <div className="h-full rounded-r-full bg-gradient-to-r from-violet-300 to-pink-200 transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-7 place-items-center rounded-lg bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white [&_svg]:size-3.5"
    >
      {children}
    </button>
  );
}

/** Split-flap digit tile (pqina Flip plugin): 60×58, hinge line and side notches. */
function FlipUnit({ v, label }: { v: string; label: string }) {
  return (
    <div className="flex w-[68px] flex-col items-center">
      <FlipTile value={v} variant="widget" />
      <span className="mt-1.5 text-[10px] leading-[13px] font-semibold tracking-[0.08em] text-white/60 uppercase">{label}</span>
    </div>
  );
}

const Dots = () => (
  <span aria-hidden className="flex h-[58px] flex-col justify-center gap-2">
    <span className="size-1 rounded-full bg-white/60" />
    <span className="size-1 rounded-full bg-white/60" />
  </span>
);

function Cell({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="min-w-0 px-2.5 pt-3 pb-3">
      <dt className="truncate text-[11px] leading-[14px] text-white/50">{label}</dt>
      <dd className={cn("mt-[3px] truncate text-[15px] leading-[19px] font-semibold tabular", className)}>{value}</dd>
    </div>
  );
}
