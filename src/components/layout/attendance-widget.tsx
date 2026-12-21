"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { ChevronDown, ChevronUp, LogIn, LogOut, Maximize2, Minimize2, Minus, PictureInPicture2, X } from "lucide-react";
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

/** mini = one-row bar; tiny = just the flip clock and the leave-by time. */
export type WidgetMode = "collapsed" | "expanded" | "mini" | "tiny";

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
  const mode: WidgetMode = raw === "expanded" || raw === "mini" || raw === "tiny" ? raw : "collapsed";
  const setMode = useCallback((m: WidgetMode) => write(KEY_MODE, m), []);
  return [mode, setMode] as const;
}

/* ------------------------------------------------------------------ */
/* Pop-out window (Document Picture-in-Picture, Chrome/Edge 116+).      */
/* Floats above every app while the site is open in some tab; the      */
/* browser closes it when that tab or the browser closes.              */
/* ------------------------------------------------------------------ */

type DocPip = { requestWindow(o?: { width?: number; height?: number }): Promise<Window>; window: Window | null };
const docPip = () => (window as unknown as { documentPictureInPicture?: DocPip }).documentPictureInPicture;
const noSub = () => () => {};

/** Copy the page's CSS, theme classes and CSS variables into the pop-out window. */
function copyStyles(src: Document, dst: Document) {
  for (const sheet of Array.from(src.styleSheets)) {
    if (sheet.href) {
      const link = dst.createElement("link");
      link.rel = "stylesheet";
      link.href = sheet.href;
      if (sheet.media.mediaText) link.media = sheet.media.mediaText;
      dst.head.append(link);
      continue;
    }
    try {
      const style = dst.createElement("style");
      // The pop-out is about:blank, so root-relative url(/…) (fonts) must become absolute.
      style.textContent = Array.from(sheet.cssRules, (r) => r.cssText).join("\n")
        .replace(/url\((['"]?)\/(?!\/)/g, `url($1${location.origin}/`);
      dst.head.append(style);
    } catch {
      /* cross-origin sheet without href: skip */
    }
  }
  dst.documentElement.className = src.documentElement.className;
  dst.documentElement.style.cssText = src.documentElement.style.cssText;
  dst.body.style.cssText = src.body.style.cssText;
  dst.body.style.margin = "0";
  dst.body.style.overflow = "hidden";
  dst.body.style.background = "#17131f";
  dst.title = "Attendance timer";
}

/** Pop-out content size (CSS px): one row, see PopOutBar. */
const POP_SIZE = { width: 320, height: 62 };

function usePopOut() {
  const supported = useSyncExternalStore(noSub, () => !!docPip(), () => false);
  const [win, setWin] = useState<Window | null>(null);
  const open = useCallback(async () => {
    const api = docPip();
    if (!api) return;
    const w = api.window ?? (await api.requestWindow(POP_SIZE));
    if (!api.window || w.document.head.childElementCount === 0) copyStyles(document, w.document);
    w.addEventListener("pagehide", () => setWin(null), { once: true });
    setWin(w);
  }, []);
  // Widget turned off, signed out or unmounted: take the pop-out down with it.
  useEffect(() => () => win?.close(), [win]);
  return { supported, win, open, close: () => win?.close() };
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

  const pop = usePopOut();
  // Tick on the pop-out's timers while it is open: the opener tab is usually hidden then, and Chrome
  // throttles a hidden tab's timers to once a minute.
  const now = useSecondTick(home.dataUpdatedAt, Date.now, pop.win);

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
  const tiny = mode === "tiny";
  const mini = mode === "mini" || tiny;
  const expanded = mode === "expanded";
  // Past the required hours the time is when they were reached, not a time still to come.
  const target = targetAt ? { label: targetAt.getTime() <= now ? "Done at" : "Leave by", time: t12(targetAt) } : null;

  const popOut = pop.supported ? pop.open : undefined;
  const bar = tiny ? (
    <TinyBar
      status={status}
      dot={dot}
      h={h} m={m} s={s}
      pct={pct}
      target={target}
      onDragStart={(e) => drag.start(e)}
      onPopOut={popOut}
      onGrow={() => setMode("mini")}
      onHide={() => setOn(false)}
    />
  ) : (
    <MiniBar
      date={format(now, "EEE, d MMM")}
      status={status}
      dot={dot}
      h={h} m={m} s={s}
      pct={pct}
      target={target}
      onDragStart={(e) => drag.start(e)}
      onPopOut={popOut}
      onShrink={() => setMode("tiny")}
      onExpand={() => setMode("collapsed")}
      onHide={() => setOn(false)}
    />
  );

  if (pop.win) {
    return createPortal(
      <PopOutBar status={status} dot={dot} h={h} m={m} s={s} pct={pct} target={target} onClose={pop.close} />,
      pop.win.document.body,
    );
  }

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
          tiny ? "w-fit" : mini ? "w-[260px] sm:w-[520px]" : "w-[300px]",
        )}
      >
        {mini ? (
          bar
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
                {pop.supported && <IconBtn label="Pop out (stays on top of other apps)" onClick={pop.open}><PictureInPicture2 /></IconBtn>}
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
            <Cell label="Check out" value={lastOut ? t12(lastOut) : "—"} className="text-red-300" />
            <Cell label="Leave by" value={targetAt ? t12(targetAt) : "—"} className="text-violet-200" />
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
 * Small view, laid out by its own width (container query): from 448px one row (date, status and target
 * pill | flip clock | buttons) with a thin progress line on the bottom edge; narrower, date and status
 * with the buttons beside them and the flip clock below.
 */
function MiniBar({
  date, status, dot, h, m, s, pct, target, onDragStart, onPopOut, onShrink, onExpand, onHide,
}: {
  date: string; status: string; dot: string; h: string; m: string; s: string; pct: number;
  target: { label: string; time: string } | null;
  onDragStart?: (e: React.PointerEvent) => void; onPopOut?: () => void; onShrink: () => void; onExpand: () => void; onHide: () => void;
}) {
  const buttons = (
    <>
      {onPopOut && <IconBtn label="Pop out (stays on top of other apps)" onClick={onPopOut}><PictureInPicture2 /></IconBtn>}
      <IconBtn label="Smaller (time and leave-by only)" onClick={onShrink}><Minus /></IconBtn>
      <IconBtn label="Show full widget" onClick={onExpand}><Maximize2 /></IconBtn>
      <IconBtn label="Hide widget" onClick={onHide}><X /></IconBtn>
    </>
  );
  return (
    <div className="@container text-white">
      <div
        onPointerDown={onDragStart && ((e) => {
          if ((e.target as Element).closest("button")) return;
          onDragStart(e);
        })}
        className={cn(
          "relative flex flex-col bg-[linear-gradient(160deg,rgb(109_74_190/0.55),rgb(64_42_118/0.45)_60%,rgb(46_32_84/0.5))] px-4 pt-3.5 pb-3.5 @md:flex-row @md:items-center @md:gap-4 @md:py-3",
          onDragStart && "cursor-grab touch-none active:cursor-grabbing",
        )}
      >
        <div className="flex items-start justify-between gap-2 @md:min-w-0 @md:flex-1">
          <div className="min-w-0">
            <p className="truncate text-[13px] leading-[17px] font-semibold">{date}</p>
            <p className="mt-[3px] flex items-center gap-[7px] text-[12px] leading-[15px] text-white/70">
              <span className={cn("size-[7px] shrink-0 rounded-full", dot)} />
              <span className="truncate">{status}</span>
            </p>
            {target && (
              <p className="mt-2 hidden h-7 max-w-full items-center gap-1.5 rounded-full bg-violet-500/35 px-3 ring-1 ring-violet-400/60 @md:inline-flex">
                <span className="shrink-0 text-[11px] leading-[14px] text-white/60">{target.label}</span>
                <span className="truncate text-[14px] leading-[18px] font-semibold tabular">{target.time}</span>
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-1 @md:hidden">{buttons}</div>
        </div>

        <div className="mt-3 flex shrink-0 items-start justify-between @md:mt-0 @md:gap-0.5" role="timer" aria-label={`Worked ${h} hours ${m} minutes`}>
          <FlipUnit v={h} label="Hours" />
          <Dots />
          <FlipUnit v={m} label="Minutes" />
          <Dots />
          <FlipUnit v={s} label="Seconds" />
        </div>

        <div className="hidden shrink-0 grid-cols-2 gap-1.5 self-center @md:grid">{buttons}</div>

        <div
          className="absolute inset-x-0 bottom-0 hidden h-[3px] bg-white/10 @md:block"
          role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Work done today"
        >
          <div className="h-full rounded-r-full bg-gradient-to-r from-violet-300 to-pink-200 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Smallest view: a header with the leave-by time (or the status) and quiet icon buttons,
 * the flip clock, then the progress bar with the percentage done.
 */
function TinyBar({
  status, dot, h, m, s, pct, target, onDragStart, onPopOut, onGrow, onHide,
}: {
  status: string; dot: string; h: string; m: string; s: string; pct: number;
  target: { label: string; time: string } | null;
  onDragStart?: (e: React.PointerEvent) => void; onPopOut?: () => void; onGrow: () => void; onHide: () => void;
}) {
  return (
    <div
      onPointerDown={onDragStart && ((e) => {
        if ((e.target as Element).closest("button")) return;
        onDragStart(e);
      })}
      className={cn(
        "flex w-[240px] flex-col gap-3 bg-[linear-gradient(160deg,rgb(109_74_190/0.55),rgb(64_42_118/0.45)_60%,rgb(46_32_84/0.5))] px-3.5 pt-3 pb-3.5 text-white",
        onDragStart && "cursor-grab touch-none active:cursor-grabbing",
      )}
    >
      <div className="flex items-center justify-between gap-2" title={status}>
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative grid size-2 shrink-0 place-items-center">
            <span className={cn("absolute inset-0 rounded-full opacity-40 blur-[3px]", dot)} />
            <span className={cn("relative size-2 rounded-full", dot)} />
          </span>
          {target ? (
            <p className="flex min-w-0 items-baseline gap-1.5">
              <span className="shrink-0 text-[10px] leading-3 font-semibold tracking-[0.08em] text-white/55 uppercase">{target.label}</span>
              <span className="truncate text-[14px] leading-[18px] font-semibold tabular">{target.time}</span>
            </p>
          ) : (
            <p className="truncate text-[12px] leading-[18px] text-white/75">{status}</p>
          )}
        </div>
        <div className="-mr-1 flex shrink-0 items-center">
          {onPopOut && <IconBtn ghost label="Pop out (stays on top of other apps)" onClick={onPopOut}><PictureInPicture2 /></IconBtn>}
          <IconBtn ghost label="Bigger" onClick={onGrow}><Maximize2 /></IconBtn>
          <IconBtn ghost label="Hide widget" onClick={onHide}><X /></IconBtn>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2" role="timer" aria-label={`Worked ${h} hours ${m} minutes`}>
        <FlipTile value={h} variant="compact" />
        <Dots small />
        <FlipTile value={m} variant="compact" />
        <Dots small />
        <FlipTile value={s} variant="compact" />
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className="h-1 flex-1 overflow-hidden rounded-full bg-white/10"
          role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Work done today"
        >
          <div className="h-full rounded-full bg-gradient-to-r from-violet-300 to-pink-200 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-[11px] leading-[14px] font-semibold text-white/60 tabular">{Math.floor(pct)}%</span>
      </div>
    </div>
  );
}

/**
 * Pop-out window content, one row: the status dot with the leave-by time (or the status before
 * there is one) on the left, the flip clock on the right, then the close button; a thin progress
 * line on the bottom edge. The browser's own title bar has the back-to-tab button.
 */
function PopOutBar({
  status, dot, h, m, s, pct, target, onClose,
}: {
  status: string; dot: string; h: string; m: string; s: string; pct: number;
  target: { label: string; time: string } | null;
  onClose: () => void;
}) {
  return (
    <div className="h-dvh bg-[#17131f] text-white">
      <div className="relative flex h-full items-center gap-3 bg-[linear-gradient(160deg,rgb(109_74_190/0.55),rgb(64_42_118/0.45)_60%,rgb(46_32_84/0.5))] px-3">
        <div className="min-w-0 flex-1" title={status}>
          {target ? (
            <>
              <p className="flex items-center gap-1.5 text-[12px] leading-[15px] text-white/60">
                <span className={cn("size-[7px] shrink-0 rounded-full", dot)} />
                <span className="truncate">{target.label}</span>
              </p>
              <p className="mt-0.5 truncate text-[16px] leading-5 font-semibold tabular">{target.time}</p>
            </>
          ) : (
            <p className="flex items-center gap-1.5 text-[12px] leading-[15px] text-white/70">
              <span className={cn("size-[7px] shrink-0 rounded-full", dot)} />
              <span className="truncate">{status}</span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5" role="timer" aria-label={`Worked ${h} hours ${m} minutes`}>
          <FlipTile value={h} variant="compact" />
          <Dots small />
          <FlipTile value={m} variant="compact" />
          <Dots small />
          <FlipTile value={s} variant="compact" />
        </div>

        <div className="shrink-0">
          <IconBtn small label="Close pop-out" onClick={onClose}><X /></IconBtn>
        </div>

        <div
          className="absolute inset-x-3 bottom-1.5 h-[3px] overflow-hidden rounded-full bg-white/10"
          role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Work done today"
        >
          <div className="h-full rounded-full bg-gradient-to-r from-violet-300 to-pink-200 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, small, ghost, children }: { label: string; onClick: () => void; small?: boolean; ghost?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "grid place-items-center transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-violet-300",
        ghost ? "size-6 rounded-md text-white/55 hover:bg-white/10 [&_svg]:size-3.5" : "bg-white/10 text-white/80 hover:bg-white/20",
        !ghost && (small ? "size-6 rounded-md [&_svg]:size-3" : "size-7 rounded-lg [&_svg]:size-3.5"),
      )}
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

const Dots = ({ small }: { small?: boolean }) => (
  <span aria-hidden className={cn("flex flex-col justify-center", small ? "h-[42px] gap-[7px]" : "h-[58px] gap-2")}>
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
