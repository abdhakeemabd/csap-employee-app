"use client";

import { useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

type Props = {
  month: Date;
  onMonthChange: (d: Date) => void;
  selected?: Date | null;
  onSelect?: (d: Date) => void;
  min?: Date | null;
  max?: Date | null;
  /** Dates (yyyy-MM-dd) to highlight, e.g. holidays. */
  marks?: Set<string>;
  /** "fill" paints today solid (calendar view); "ring" outlines it (pickers, where the fill means "selected"). */
  today?: "fill" | "ring";
  className?: string;
};

/** Monday-first month grid shared by the date picker and the holiday calendar. */
export function MonthGrid({ month, onMonthChange, selected, onSelect, min, max, marks, today = "ring", className }: Props) {
  const now = new Date();
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const minKey = min ? dayKey(min) : null;
  const maxKey = max ? dayKey(max) : null;
  const canPrev = !minKey || dayKey(endOfMonth(addMonths(month, -1))) >= minKey;
  const canNext = !maxKey || dayKey(startOfMonth(addMonths(month, 1))) <= maxKey;
  const [view, setView] = useState<"days" | "months">("days");
  const [year, setYear] = useState(month.getFullYear());
  const monthAllowed = (y: number, m: number) => {
    const first = dayKey(new Date(y, m, 1));
    const last = dayKey(endOfMonth(new Date(y, m, 1)));
    return (!minKey || last >= minKey) && (!maxKey || first <= maxKey);
  };

  return (
    <div className={cn("select-none", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={view === "months"}
          onClick={() => { setYear(month.getFullYear()); setView((v) => (v === "days" ? "months" : "days")); }}
          className="group flex items-center gap-1 rounded-lg px-1.5 py-1 text-[15px] font-semibold transition-colors hover:bg-white/[0.06]"
          title="Change month and year"
        >
          {view === "days" ? format(month, "MMMM yyyy") : year}
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", view === "months" && "rotate-180")} />
        </button>
        <div className="flex gap-1.5">
          {view === "days" ? (
            <>
              <NavBtn label="Previous month" disabled={!canPrev} onClick={() => onMonthChange(addMonths(month, -1))}><ChevronLeft className="size-4" /></NavBtn>
              <NavBtn label="Next month" disabled={!canNext} onClick={() => onMonthChange(addMonths(month, 1))}><ChevronRight className="size-4" /></NavBtn>
            </>
          ) : (
            <>
              <NavBtn label="Previous year" disabled={!!minKey && `${year - 1}-12-31` < minKey} onClick={() => setYear((y) => y - 1)}><ChevronLeft className="size-4" /></NavBtn>
              <NavBtn label="Next year" disabled={!!maxKey && `${year + 1}-01-01` > maxKey} onClick={() => setYear((y) => y + 1)}><ChevronRight className="size-4" /></NavBtn>
            </>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {view === "months" ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            key="months"
            className="grid grid-cols-3 gap-2"
          >
            {Array.from({ length: 12 }, (_, m) => {
              const on = year === month.getFullYear() && m === month.getMonth();
              const isNow = year === now.getFullYear() && m === now.getMonth();
              const ok = monthAllowed(year, m);
              return (
                <button
                  key={m}
                  type="button"
                  disabled={!ok}
                  onClick={() => { onMonthChange(new Date(year, m, 1)); setView("days"); }}
                  className={cn(
                    "h-11 rounded-xl text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                    on ? "bg-primary text-white shadow-md shadow-primary/40" : "bg-white/[0.04] hover:bg-white/[0.09]",
                    isNow && !on && "ring-1 ring-primary/60 ring-inset",
                  )}
                >
                  {format(new Date(year, m, 1), "MMM")}
                </button>
              );
            })}
            <div className="col-span-3 mt-1 flex justify-center">
              <button
                type="button"
                onClick={() => { onMonthChange(startOfMonth(now)); setView("days"); }}
                className="rounded-lg px-3 py-1 text-xs font-medium text-violet-300 hover:bg-white/[0.05]"
              >
                Jump to this month
              </button>
            </div>
          </motion.div>
        ) : (
      <motion.div key="days" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="pb-2 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{w}</span>
        ))}
      </div>

      <motion.div
        key={format(month, "yyyy-MM")}
        initial={{ opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
        className="grid grid-cols-7 gap-y-1 text-center"
      >
        {days.map((d) => {
          const key = dayKey(d);
          const outside = !isSameMonth(d, month);
          const isToday = isSameDay(d, now);
          const isSel = !!selected && isSameDay(d, selected);
          const marked = marks?.has(key);
          const disabled = (!!minKey && key < minKey) || (!!maxKey && key > maxKey);
          const Tag = onSelect ? "button" : "span";
          return (
            <span key={key} className="flex justify-center">
              <Tag
                {...(onSelect ? { type: "button" as const, disabled, onClick: () => onSelect(d), "aria-pressed": isSel, "aria-label": format(d, "EEEE, dd MMMM yyyy") } : {})}
                className={cn(
                  "relative grid size-9 place-items-center rounded-xl text-[13px] tabular transition-colors",
                  onSelect && !disabled && "cursor-pointer hover:bg-white/[0.06]",
                  outside && "text-muted-foreground/35",
                  disabled && "cursor-not-allowed text-muted-foreground/30",
                  marked && !isSel && "font-semibold text-rose-300 outline-dashed outline-[1.5px] -outline-offset-2 outline-rose-400/80",
                  isToday && !isSel && (today === "fill" ? "bg-indigo-500 font-semibold text-white shadow-md shadow-indigo-500/40 outline-none" : "ring-1 ring-primary/70 ring-inset"),
                  isSel && "bg-primary font-semibold text-white shadow-md shadow-primary/40 hover:bg-primary",
                )}
              >
                {format(d, "d")}
              </Tag>
            </span>
          );
        })}
      </motion.div>
      </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavBtn({ children, label, disabled, onClick }: { children: React.ReactNode; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-lg bg-white/[0.06] text-muted-foreground transition-colors hover:bg-white/[0.1] hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}
