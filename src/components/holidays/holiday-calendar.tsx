"use client";

import { useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

/**
 * Figma holiday calendar: 18px month title with chevron (opens a month picker), 36px round nav buttons,
 * MON–SUN headers, 36px day cells on a 44px pitch. Today = violet fill, holiday = pink outline.
 */
export function HolidayCalendar({
  month, onMonthChange, holidays, selectedKey, onSelectHoliday,
}: {
  month: Date;
  onMonthChange: (d: Date) => void;
  /** yyyy-MM-dd keys of holidays. */
  holidays: Set<string>;
  selectedKey?: string | null;
  onSelectHoliday?: (key: string) => void;
}) {
  const now = new Date();
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const [view, setView] = useState<"days" | "months">("days");
  const [year, setYear] = useState(month.getFullYear());

  return (
    <div className="select-none">
      <div className="mb-3.5 flex h-9 items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={view === "months"}
          onClick={() => { setYear(month.getFullYear()); setView((v) => (v === "days" ? "months" : "days")); }}
          className="-ml-1.5 flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-lg leading-[23px] font-semibold transition-colors hover:bg-white/[0.06]"
          title="Change month and year"
        >
          {view === "days" ? format(month, "MMMM yyyy") : year}
          <ChevronDown className={cn("size-3.5 text-white/55 transition-transform", view === "months" && "rotate-180")} />
        </button>
        <div className="flex gap-2">
          <NavBtn label={view === "days" ? "Previous month" : "Previous year"} onClick={() => (view === "days" ? onMonthChange(addMonths(month, -1)) : setYear((y) => y - 1))}>
            <ChevronLeft className="size-4" />
          </NavBtn>
          <NavBtn label={view === "days" ? "Next month" : "Next year"} onClick={() => (view === "days" ? onMonthChange(addMonths(month, 1)) : setYear((y) => y + 1))}>
            <ChevronRight className="size-4" />
          </NavBtn>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {view === "months" ? (
          <motion.div
            key="months"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="grid grid-cols-3 gap-2 pb-1"
          >
            {Array.from({ length: 12 }, (_, m) => {
              const on = year === month.getFullYear() && m === month.getMonth();
              const isNow = year === now.getFullYear() && m === now.getMonth();
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => { onMonthChange(new Date(year, m, 1)); setView("days"); }}
                  className={cn(
                    "h-11 rounded-full text-[13px] font-medium transition-colors",
                    on ? "bg-violet-700 text-white shadow-[0_0_18px_rgb(124_58_237/0.55)]" : "bg-white/[0.04] hover:bg-white/[0.09]",
                    isNow && !on && "ring-1 ring-violet-400/60 ring-inset",
                  )}
                >
                  {format(new Date(year, m, 1), "MMM")}
                </button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div key="days" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <div className="grid grid-cols-7 text-center">
              {WEEKDAYS.map((w) => (
                <span key={w} className="h-[18px] text-[11px] leading-[14px] font-medium tracking-wide text-white/40 uppercase">{w}</span>
              ))}
            </div>
            <motion.div
              key={format(month, "yyyy-MM")}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-2 grid grid-cols-7 gap-y-2 text-center"
            >
              {days.map((d) => {
                const key = dayKey(d);
                const outside = !isSameMonth(d, month);
                const isToday = isSameDay(d, now);
                const isHoliday = holidays.has(key);
                const isSel = isHoliday && selectedKey === key;
                const Tag = isHoliday && onSelectHoliday ? "button" : "span";
                return (
                  <span key={key} className="flex justify-center">
                    <Tag
                      {...(Tag === "button"
                        ? { type: "button" as const, onClick: () => onSelectHoliday?.(key), "aria-pressed": isSel, "aria-label": `Holiday, ${format(d, "EEEE, d MMMM yyyy")}` }
                        : {})}
                      className={cn(
                        "grid size-9 place-items-center rounded-[11px] text-sm leading-[18px] tabular transition-colors",
                        outside && "text-white/25",
                        isHoliday && "font-semibold text-pink-200 ring-[1.5px] ring-pink-300/80 ring-inset",
                        isHoliday && "cursor-pointer hover:bg-pink-300/10",
                        isSel && "bg-pink-300/15",
                        isToday && "bg-violet-700 font-semibold text-white shadow-[0_0_18px_rgb(124_58_237/0.6)]",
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

function NavBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-white/70 transition-colors hover:bg-white/[0.09] hover:text-white"
    >
      {children}
    </button>
  );
}
