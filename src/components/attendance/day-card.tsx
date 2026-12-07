"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, CircleAlert, FilePlus2, Wifi } from "lucide-react";
import type { AttendanceLogEntry } from "@/lib/api/types";
import { PunchRow } from "@/components/shared/punch-row";
import { StatusPill, statusTone } from "@/components/shared/page";
import { clockText, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  entry: AttendanceLogEntry;
  defaultOpen?: boolean;
  index: number;
  canDelete: boolean;
  canRequest: boolean;
  onDelete: (iso: string, label: string) => void;
  onRequest: (date: string) => void;
};

export function DayCard({ entry, defaultOpen, index, canDelete, canRequest, onDelete, onRequest }: Props) {
  const [open, setOpen] = useState(!!defaultOpen);
  const tone = statusTone(entry.status_display);
  const rows = entry.punches.flatMap((p) => {
    const out: { key: string; time: string; type: "IN" | "OUT"; iso: string | null; reg: boolean }[] = [];
    if (p.clock_in) out.push({ key: `${p.id}-in`, time: clockText(p.clock_in) ?? "", type: "IN", iso: p.clock_in_iso, reg: p.is_regularized });
    if (p.clock_out) out.push({ key: `${p.id}-out`, time: clockText(p.clock_out) ?? "", type: "OUT", iso: p.clock_out_iso, reg: p.is_regularized });
    return out;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 10) * 0.035, duration: 0.35 }}
      className="overflow-hidden rounded-2xl border border-white/[0.06] bg-card"
    >
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-white/[0.02] sm:px-4" aria-expanded={open}>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone === "success" ? "bg-success/15 text-success" : tone === "danger" ? "bg-destructive/15 text-destructive" : tone === "warning" ? "bg-warning/15 text-warning" : "bg-white/5 text-muted-foreground")}>
          {tone === "success" ? <Check className="size-4" /> : <CircleAlert className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold sm:text-sm">
            {fmtDate(entry.date, "dd MMM")}
            <span className="text-xs font-normal text-muted-foreground">{entry.day_name.slice(0, 3)}</span>
            {(entry.is_remote_work || entry.work_mode === "Remote") && <Wifi className="size-3.5 text-info" aria-label="Remote" />}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">{entry.shift_display ?? "No shift"}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-[13px] font-semibold tabular">{entry.worked_hours} hr</span>
          <StatusPill status={entry.status_display} className="normal-case" />
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="space-y-2 border-t border-white/[0.05] px-3 pt-3 pb-3 sm:px-4">
              {rows.length === 0 && <p className="py-2 text-center text-xs text-muted-foreground">No punches recorded.</p>}
              {rows.map((r, i) => (
                <PunchRow
                  key={r.key}
                  index={i}
                  compact
                  time={r.time}
                  type={r.type}
                  regularized={r.reg}
                  onDelete={canDelete && r.iso ? () => onDelete(r.iso!, `${r.time} on ${fmtDate(entry.date, "dd MMM")}`) : undefined}
                />
              ))}
              {entry.punch_request && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/10 px-3 py-2.5 text-xs">
                  <span>
                    Attendance request · <span className="text-muted-foreground">{entry.punch_request.category_display}</span>
                    {entry.punch_request.admins_note && <span className="block text-[11px] text-muted-foreground">Note: {entry.punch_request.admins_note}</span>}
                  </span>
                  <StatusPill status={entry.punch_request.status_display} />
                </div>
              )}
              {canRequest && entry.can_request_attendance && (
                <button
                  type="button"
                  onClick={() => onRequest(entry.date)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 py-2.5 text-xs font-medium text-violet-300 transition-colors hover:bg-primary/10"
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
