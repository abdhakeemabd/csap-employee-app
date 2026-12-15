"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight, CalendarMinus2, Check, ChevronDown, CircleDashed, CircleX, Clock3, FilePlus2, LogIn, LogOut, Moon, PartyPopper, Sunrise, Trash2, Wifi,
} from "lucide-react";
import type { AttendanceLogEntry } from "@/lib/api/types";
import { Pill, StatusPill } from "@/components/shared/page";
import { clockText, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { KIND_CHIP, KIND_TONE, clock12, hoursText, secondsText, statusKind, type Kind } from "./utils";

type Props = {
  entry: AttendanceLogEntry;
  defaultOpen?: boolean;
  index: number;
  /** Today's row while still checked in: shows "In progress" and a "Now" chip. */
  inProgress?: boolean;
  /** Live worked seconds for today's row (the log value only updates on punches). */
  liveWorked?: number | null;
  canDelete: boolean;
  canRequest: boolean;
  onDelete: (iso: string, label: string) => void;
  onRequest: (date: string) => void;
};

const ICON: Record<Kind, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  present: Check, late: Clock3, absent: CircleX, half: Sunrise, leave: CalendarMinus2, off: Moon, holiday: PartyPopper, progress: ArrowRight, pending: CircleDashed,
};

/** Column template shared by the rows (Figma: 36 icon · date · in · out · worked · pill · 32 chevron, 12px gaps). */
export const LOG_COLS = "grid-cols-[36px_minmax(0,1fr)_auto_32px] sm:grid-cols-[36px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)_32px]";

export function DayCard({ entry, defaultOpen, index, inProgress, liveWorked, canDelete, canRequest, onDelete, onRequest }: Props) {
  const [open, setOpen] = useState(!!defaultOpen);
  const kind = statusKind(entry.status, inProgress);
  const Icon = ICON[kind];
  const location = entry.work_mode || (entry.is_remote_work ? "Remote" : "");
  const rows = entry.punches.flatMap((p) => {
    const out: { key: string; time: string; type: "IN" | "OUT"; iso: string | null; reg: boolean }[] = [];
    if (p.clock_in) out.push({ key: `${p.id}-in`, time: clockText(p.clock_in) ?? "", type: "IN", iso: p.clock_in_iso, reg: p.is_regularized });
    if (p.clock_out) out.push({ key: `${p.id}-out`, time: clockText(p.clock_out) ?? "", type: "OUT", iso: p.clock_out_iso, reg: p.is_regularized });
    return out;
  });
  const checkIn = clock12(entry.first_in);
  const checkOut = inProgress ? null : clock12(entry.last_out);
  const worked = liveWorked != null ? secondsText(liveWorked) : !checkIn && /^0+:00$/.test(entry.worked_hours) ? "–" : /\d/.test(entry.worked_hours) ? hoursText(entry.worked_hours) : "–";
  const dateText = fmtDate(entry.date, "EEE, d MMM");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 10) * 0.03, duration: 0.35 }}
      className={cn("overflow-hidden rounded-2xl transition-colors", open ? "bg-white/[0.045]" : "hover:bg-white/[0.025]")}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn("grid h-14 w-full items-center gap-x-3 px-3 text-left", LOG_COLS)}
      >
        <span className={cn("grid size-9 place-items-center rounded-[10px]", KIND_CHIP[kind])}>
          <Icon className="size-[17px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 truncate text-sm leading-[18px] font-semibold">
            {dateText}
            {(entry.is_remote_work || /remote/i.test(entry.work_mode)) && <Wifi className="size-3.5 shrink-0 text-blue-300" aria-label="Remote" />}
          </span>
          <span className="block truncate text-xs leading-[15px] text-white/50 sm:hidden">
            {checkIn ?? "–"} – {checkOut ?? "–"} · {worked}
          </span>
        </span>
        <span className="hidden truncate text-sm leading-[18px] text-white/60 tabular sm:block">{checkIn ?? "–"}</span>
        <span className="hidden truncate text-sm leading-[18px] text-white/60 tabular sm:block">{checkOut ?? "–"}</span>
        <span className="hidden truncate text-sm leading-[18px] font-semibold tabular sm:block">{worked}</span>
        <span className="min-w-0">
          {inProgress ? (
            <Pill tone="primary" className="h-7 px-3">In progress</Pill>
          ) : (
            <Pill tone={KIND_TONE[kind]} className={cn("h-7 px-3", kind === "holiday" && "bg-pink-300/12 text-pink-300")}>
              {entry.status_display}
            </Pill>
          )}
        </span>
        <span className={cn("grid size-8 place-items-center rounded-full bg-white/[0.06] text-white/70 transition-transform duration-300", open && "rotate-180")}>
          <ChevronDown className="size-4" strokeWidth={1.75} />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="pr-3 pb-4 pl-3 sm:pl-[60px]">
              <p className="mt-1 text-xs leading-[15px] text-white/45">
                Check-ins &amp; check-outs · {rows.length} recorded
                {entry.shift_display && <span className="hidden sm:inline"> · {entry.shift_display}</span>}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {rows.length === 0 && <p className="py-1 text-[13px] text-white/45">No punches recorded.</p>}
                {rows.map((r) => (
                  <PunchChip
                    key={r.key}
                    type={r.type}
                    time={clock12(r.time) ?? r.time}
                    sub={[r.type === "IN" ? "Check in" : "Check out", location].filter(Boolean).join(" · ")}
                    regularized={r.reg}
                    onDelete={canDelete && r.iso ? () => onDelete(r.iso!, `${r.time} on ${fmtDate(entry.date, "dd MMM")}`) : undefined}
                  />
                ))}
                {inProgress && <PunchChip type="NOW" time="Now" sub={["Still checked in", location].filter(Boolean).join(" · ")} />}
              </div>

              {entry.punch_request && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] bg-violet-400/10 px-3.5 py-2.5 text-[13px]">
                  <span className="min-w-0">
                    Attendance request · <span className="text-white/55">{entry.punch_request.category_display}</span>
                    {entry.punch_request.admins_note && <span className="block truncate text-xs text-white/50">Note: {entry.punch_request.admins_note}</span>}
                  </span>
                  <StatusPill status={entry.punch_request.status_display} />
                </div>
              )}
              {canRequest && entry.can_request_attendance && (
                <button
                  type="button"
                  onClick={() => onRequest(entry.date)}
                  className="mt-3 flex items-center gap-2 rounded-full border border-dashed border-violet-400/45 px-4 py-2 text-[13px] font-medium text-violet-300 transition-colors hover:bg-violet-400/10"
                >
                  <FilePlus2 className="size-3.5" /> Request attendance for this day
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function PunchChip({ type, time, sub, regularized, onDelete }: { type: "IN" | "OUT" | "NOW"; time: string; sub: string; regularized?: boolean; onDelete?: () => void }) {
  const chip = type === "IN" ? "bg-teal-300/12 text-teal-300" : type === "OUT" ? "bg-red-400/14 text-red-300" : "bg-violet-400/16 text-violet-300";
  const Icon = type === "IN" ? LogIn : type === "OUT" ? LogOut : Clock3;
  return (
    <div className="group flex h-[51px] min-w-0 items-center gap-2.5 rounded-[14px] bg-black/25 pr-[15px] pl-[9px]">
      <span className={cn("grid size-[30px] shrink-0 place-items-center rounded-[9px]", chip)}>
        <Icon className="size-[15px]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm leading-[18px] font-semibold tabular">{time}</span>
        <span className="block truncate text-[11px] leading-[14px] text-white/50">
          {sub}
          {regularized && <span className="text-violet-300"> · Regularised</span>}
        </span>
      </span>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="Request punch deletion"
          className="-mr-1.5 ml-1 grid size-7 shrink-0 place-items-center rounded-lg text-white/35 transition-colors hover:bg-red-400/15 hover:text-red-300"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}
