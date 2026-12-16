"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, addMonths, addYears, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, parse, startOfMonth, startOfWeek } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

/** ISO 8601: weeks start on Monday. */
const WEEKDAYS = [
  { short: "Mon", long: "Monday" }, { short: "Tue", long: "Tuesday" }, { short: "Wed", long: "Wednesday" },
  { short: "Thu", long: "Thursday" }, { short: "Fri", long: "Friday" }, { short: "Sat", long: "Saturday" }, { short: "Sun", long: "Sunday" },
];
const fromKey = (k: string) => parse(k, "yyyy-MM-dd", new Date());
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

/**
 * Monday-first (ISO 8601) month grid shared by the date picker and the holiday calendar.
 * Picker mode follows the WAI-ARIA APG date-picker grid: one tab stop, arrows move by day/week,
 * Home/End to the week's ends, PageUp/PageDown by month, Shift+PageUp/PageDown by year, Enter/Space picks.
 */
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
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const [year, setYear] = useState(month.getFullYear());
  // Year view shows 12 years at a time (e.g. 2016-2027), paged by the arrows.
  const pageStart = Math.floor(year / 12) * 12;
  const yearAllowed = (y: number) => (!minKey || `${y}-12-31` >= minKey) && (!maxKey || `${y}-01-01` <= maxKey);
  const open = (v: "months" | "years") => {
    setYear(month.getFullYear());
    setView((cur) => (cur === v ? "days" : v));
  };
  const clamp = (d: Date) => {
    const k = dayKey(d);
    if (minKey && k < minKey) return fromKey(minKey);
    if (maxKey && k > maxKey) return fromKey(maxKey);
    return d;
  };
  const inMonth = (d?: Date | null) => !!d && isSameMonth(d, month);

  // Keyboard focus (roving tabindex): the one day that is tabbable / focused.
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const moved = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  const tabKey =
    focusKey && inMonth(fromKey(focusKey))
      ? focusKey
      : dayKey(clamp(inMonth(selected) ? selected! : inMonth(now) ? now : startOfMonth(month)));
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-day="${tabKey}"]`)?.focus();
  }, [tabKey]);

  function onGridKey(e: React.KeyboardEvent) {
    if (!onSelect) return;
    const cur = fromKey(tabKey);
    const dow = (cur.getDay() + 6) % 7; // 0 = Monday
    const map: Record<string, () => Date> = {
      ArrowLeft: () => addDays(cur, -1),
      ArrowRight: () => addDays(cur, 1),
      ArrowUp: () => addDays(cur, -7),
      ArrowDown: () => addDays(cur, 7),
      Home: () => addDays(cur, -dow),
      End: () => addDays(cur, 6 - dow),
      PageUp: () => (e.shiftKey ? addYears(cur, -1) : addMonths(cur, -1)),
      PageDown: () => (e.shiftKey ? addYears(cur, 1) : addMonths(cur, 1)),
    };
    const go = map[e.key];
    if (!go) return;
    e.preventDefault();
    const next = clamp(go());
    if (!isSameMonth(next, month)) onMonthChange(startOfMonth(next));
    moved.current = true;
    setFocusKey(dayKey(next));
  }

  const monthAllowed = (y: number, m: number) => {
    const first = dayKey(new Date(y, m, 1));
    const last = dayKey(endOfMonth(new Date(y, m, 1)));
    return (!minKey || last >= minKey) && (!maxKey || first <= maxKey);
  };

  return (
    <div className={cn("select-none", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center">
          {view === "years" ? (
            <HeaderBtn open onClick={() => setView("months")} title="Back to months">{pageStart} – {pageStart + 11}</HeaderBtn>
          ) : (
            <>
              <HeaderBtn open={view === "months"} onClick={() => open("months")} title="Choose month">
                {view === "days" ? format(month, "MMMM") : "Month"}
              </HeaderBtn>
              <HeaderBtn open={false} onClick={() => { setYear(view === "months" ? year : month.getFullYear()); setView("years"); }} title="Choose year">
                {view === "days" ? month.getFullYear() : year}
              </HeaderBtn>
            </>
          )}
        </div>
        <div className="flex gap-1.5">
          {view === "days" && (
            <>
              <NavBtn label="Previous month" disabled={!canPrev} onClick={() => onMonthChange(addMonths(month, -1))}><ChevronLeft className="size-4" /></NavBtn>
              <NavBtn label="Next month" disabled={!canNext} onClick={() => onMonthChange(addMonths(month, 1))}><ChevronRight className="size-4" /></NavBtn>
            </>
          )}
          {view === "months" && (
            <>
              <NavBtn label="Previous year" disabled={!yearAllowed(year - 1)} onClick={() => setYear((y) => y - 1)}><ChevronLeft className="size-4" /></NavBtn>
              <NavBtn label="Next year" disabled={!yearAllowed(year + 1)} onClick={() => setYear((y) => y + 1)}><ChevronRight className="size-4" /></NavBtn>
            </>
          )}
          {view === "years" && (
            <>
              <NavBtn label="Previous 12 years" disabled={!yearAllowed(pageStart - 1)} onClick={() => setYear((y) => y - 12)}><ChevronLeft className="size-4" /></NavBtn>
              <NavBtn label="Next 12 years" disabled={!yearAllowed(pageStart + 12)} onClick={() => setYear((y) => y + 12)}><ChevronRight className="size-4" /></NavBtn>
            </>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {view === "years" ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            key={`years-${pageStart}`}
            className="grid grid-cols-3 gap-2"
          >
            {Array.from({ length: 12 }, (_, i) => {
              const y = pageStart + i;
              const on = y === month.getFullYear();
              const isNow = y === now.getFullYear();
              return (
                <button
                  key={y}
                  type="button"
                  disabled={!yearAllowed(y)}
                  aria-pressed={on}
                  onClick={() => { setYear(y); setView("months"); }}
                  className={cn(
                    "h-11 rounded-xl text-[13px] font-medium tabular transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                    on ? "bg-primary text-white shadow-md shadow-primary/40" : "bg-white/[0.04] hover:bg-white/[0.09]",
                    isNow && !on && "ring-1 ring-primary/60 ring-inset",
                  )}
                >
                  {y}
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
        ) : view === "months" ? (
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
      <div role="grid" aria-label={format(month, "MMMM yyyy")} ref={grid} onKeyDown={onGridKey}>
      <div role="row" className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w.short} role="columnheader" aria-label={w.long} className="pb-2 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{w.short}</span>
        ))}
      </div>

      <motion.div
        key={format(month, "yyyy-MM")}
        initial={{ opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
        role="rowgroup"
        className="grid gap-y-1"
      >
        {Array.from({ length: days.length / 7 }, (_, w) => (
          <div key={w} role="row" className="grid grid-cols-7 text-center">
            {days.slice(w * 7, w * 7 + 7).map((d) => {
              const key = dayKey(d);
              const outside = !isSameMonth(d, month);
              const isToday = isSameDay(d, now);
              const isSel = !!selected && isSameDay(d, selected);
              const marked = marks?.has(key);
              const disabled = (!!minKey && key < minKey) || (!!maxKey && key > maxKey);
              const Tag = onSelect ? "button" : "span";
              return (
                <span key={key} role="gridcell" aria-selected={onSelect ? isSel : undefined} className="flex justify-center">
                  <Tag
                    {...(onSelect
                      ? {
                          type: "button" as const,
                          disabled,
                          "data-day": key,
                          tabIndex: key === tabKey ? 0 : -1,
                          onClick: () => { setFocusKey(key); onSelect(d); },
                          "aria-label": `${format(d, "EEEE, d MMMM yyyy")}${isToday ? ", today" : ""}${marked ? ", marked" : ""}`,
                        }
                      : {})}
                    aria-current={isToday ? "date" : undefined}
                    className={cn(
                      "relative grid size-9 place-items-center rounded-xl text-[13px] tabular transition-colors outline-none",
                      onSelect && !disabled && "cursor-pointer hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-violet-300",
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
          </div>
        ))}
      </motion.div>
      </div>
      </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HeaderBtn({ children, open, onClick, title }: { children: React.ReactNode; open: boolean; onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      title={title}
      className={cn(
        "flex items-center gap-1 rounded-lg px-1.5 py-1 text-[15px] font-semibold tabular transition-colors hover:bg-white/[0.06]",
        open && "bg-white/[0.06]",
      )}
    >
      {children}
      <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
    </button>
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
