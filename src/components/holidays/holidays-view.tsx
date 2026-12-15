"use client";

import { useMemo, useState } from "react";
import { differenceInCalendarDays, format, isSameMonth, startOfMonth } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { PartyPopper } from "lucide-react";
import type { Holiday } from "@/lib/api/types";
import { useHolidays } from "@/lib/api/hooks";
import { EmptyState, ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { toDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HolidayCalendar, dayKey } from "./holiday-calendar";

type Row = Holiday & { d: Date; key: string };

function inDays(n: number) {
  if (n <= 0) return "Today";
  if (n === 1) return "Tomorrow";
  return `In ${n} days`;
}

export function HolidaysView() {
  const q = useHolidays(true);
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const rows = useMemo<Row[]>(
    () =>
      (q.data?.holidays ?? [])
        .flatMap((h) => {
          const d = toDate(h.date);
          return d ? [{ ...h, d, key: dayKey(d) }] : [];
        })
        .sort((a, b) => a.d.getTime() - b.d.getTime()),
    [q.data?.holidays],
  );
  const today = new Date();
  const todayKey = dayKey(today);
  const next = rows.find((h) => h.is_upcoming && h.key >= todayKey) ?? rows.find((h) => h.is_upcoming);
  const years = [...new Set(rows.map((h) => h.d.getFullYear()))];
  const year = pickedYear ?? next?.d.getFullYear() ?? (years.includes(today.getFullYear()) ? today.getFullYear() : years[0]) ?? today.getFullYear();
  const yearRows = rows.filter((h) => h.d.getFullYear() === year);
  const remaining = yearRows.filter((h) => h.is_upcoming).length;
  const marks = useMemo(() => new Set(rows.map((h) => h.key)), [rows]);
  const inMonth = rows.filter((h) => isSameMonth(h.d, month));
  const calendarName = q.data?.holiday_list?.holiday_list_name;

  function pickYear(y: number) {
    setPickedYear(y);
    setSelectedKey(null);
    const first = rows.find((h) => h.d.getFullYear() === y);
    setMonth(startOfMonth(y === today.getFullYear() ? today : first?.d ?? new Date(y, 0, 1)));
  }

  function focus(h: Row) {
    setMonth(startOfMonth(h.d));
    setSelectedKey(h.key);
  }

  return (
    <div>
      <PageHeader title="Holidays" />
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      {/* Next holiday + year at a glance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_402px]">
        <Surface tint="teal" className="relative flex min-h-[183px] flex-col justify-between gap-4 p-7 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="text-[15px] leading-[19px] font-medium text-white/70">Next holiday</p>
            {q.isLoading ? (
              <Skeleton className="mt-2.5 h-16 w-52 rounded-xl" />
            ) : next ? (
              <>
                <p className="mt-2.5 text-[44px] leading-[56px] font-semibold tracking-[-0.02em] text-teal-300 tabular sm:text-[52px] sm:leading-[64px]">
                  {format(next.d, "d MMM")}
                </p>
                <p className="mt-2.5 truncate text-[15px] leading-5 text-white/70">
                  {next.holiday_name} · {next.day_name || format(next.d, "EEEE")}
                </p>
              </>
            ) : (
              <p className="mt-2.5 text-[15px] leading-5 text-white/55">No upcoming holidays published.</p>
            )}
          </div>
          {next && (
            <button
              type="button"
              onClick={() => { setPickedYear(next.d.getFullYear()); focus(next); }}
              className="inline-flex h-9 shrink-0 items-center self-start rounded-full border border-teal-300/20 bg-teal-300/12 px-4 text-[13px] leading-[17px] font-medium text-teal-200 transition-colors hover:bg-teal-300/20 sm:self-end"
              title="Show in calendar"
            >
              {inDays(differenceInCalendarDays(next.d, today))}
            </button>
          )}
        </Surface>

        <Surface className="p-7">
          <h2 className="text-[15px] leading-[19px] font-semibold">{year} at a glance</h2>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <Glance label="Total" value={q.isLoading ? "–" : yearRows.length} />
            <Glance label="Remaining" value={q.isLoading ? "–" : remaining} className="text-teal-300" />
            {/* The holidays API has no optional/restricted flag yet. */}
            <Glance label="Optional" value="—" className="text-amber-300/60" />
          </div>
        </Surface>
      </div>

      {/* Year switch + calendar name */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Year" className="flex gap-2">
          {(years.length ? years : [year]).map((y) => {
            const on = y === year;
            return (
              <button
                key={y}
                role="tab"
                aria-selected={on}
                type="button"
                onClick={() => pickYear(y)}
                className={cn(
                  "h-[42px] rounded-full border px-[19px] text-sm font-medium tabular transition-colors",
                  on ? "border-white bg-white text-neutral-950" : "border-white/[0.1] bg-white/[0.03] text-white/70 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                {y}
              </button>
            );
          })}
        </div>
        {calendarName && <p className="text-[13px] leading-[17px] text-white/40">{calendarName}</p>}
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[520px_minmax(0,1fr)]">
        {/* Calendar */}
        <Surface className="p-[22px] lg:sticky lg:top-6">
          {q.isLoading ? (
            <Skeleton className="h-[290px] rounded-2xl" />
          ) : (
            <HolidayCalendar month={month} onMonthChange={setMonth} holidays={marks} selectedKey={selectedKey} onSelectHoliday={setSelectedKey} />
          )}
          <div className="mt-3.5 flex items-center gap-[18px] border-t border-white/[0.07] pt-3.5 text-xs leading-[15px] text-white/55">
            <span className="flex items-center gap-[7px]"><span className="size-3 rounded-full bg-violet-600 shadow-[0_0_8px_rgb(124_58_237/0.7)]" /> Today</span>
            <span className="flex items-center gap-[7px]"><span className="size-3 rounded-full ring-[1.5px] ring-pink-300/80 ring-inset" /> Holiday</span>
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            {inMonth.length > 0 && (
              <motion.ul
                key={format(month, "yyyy-MM")}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3.5 space-y-1.5"
              >
                {inMonth.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedKey(h.key)}
                      className={cn(
                        "flex min-h-[35px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13px] leading-[17px] transition-colors",
                        selectedKey === h.key ? "bg-pink-300/[0.14] ring-1 ring-pink-300/25 ring-inset" : "bg-pink-300/[0.07] hover:bg-pink-300/[0.1]",
                      )}
                    >
                      <span className="truncate font-medium">{h.holiday_name}</span>
                      <span className="shrink-0 text-white/55">{format(h.d, "EEE, d MMM")}</span>
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </Surface>

        {/* Holiday cards */}
        <section className="min-w-0" aria-label={`${year} holidays`}>
          {q.isLoading && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[110px] rounded-[22px]" />)}
            </div>
          )}
          {q.data && yearRows.length === 0 && (
            <EmptyState title="No holidays" description="Your company hasn't published holidays for this year yet." icon={<PartyPopper className="size-6" />} />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {yearRows.map((h, i) => (
              <HolidayTile key={h.id} h={h} index={i} highlight={h.id === next?.id} selected={h.key === selectedKey} onClick={() => focus(h)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Glance({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className="min-w-0">
      <p className={cn("text-[34px] leading-[41px] font-semibold tracking-[-0.02em] tabular", className)}>{value}</p>
      <p className="mt-1 text-xs leading-[15px] text-white/55">{label}</p>
    </div>
  );
}

function HolidayTile({ h, index, highlight, selected, onClick }: { h: Row; index: number; highlight: boolean; selected: boolean; onClick: () => void }) {
  const past = !h.is_upcoming;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      title="Show in calendar"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 10) * 0.03 }}
      whileHover={{ y: -2 }}
      className={cn(
        "surface flex min-h-[110px] w-full items-center gap-4 rounded-[22px]! p-5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-violet-400/40",
        highlight && "surface-teal border-teal-300/35! shadow-[0_0_32px_-12px_rgb(94_234_212/0.45)]",
        selected && !highlight && "border-pink-300/35!",
        past && !highlight && !selected && "opacity-50 hover:opacity-80",
      )}
    >
      <span
        className={cn(
          "flex h-[68px] w-16 shrink-0 flex-col items-center justify-center rounded-2xl border",
          highlight ? "border-teal-300/25 bg-teal-300/15 text-teal-200" : "border-white/[0.06] bg-white/[0.05]",
          past && !highlight && "text-white/55",
        )}
      >
        <span className="text-[22px] leading-[26px] font-semibold tabular">{format(h.d, "d")}</span>
        <span className={cn("mt-0.5 text-[11px] leading-[14px] font-medium uppercase", highlight ? "text-teal-200/80" : "text-white/45")}>
          {format(h.d, "MMM")}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-base leading-5 font-semibold", past && !highlight && "text-white/70")}>{h.holiday_name}</span>
        <span className="mt-1.5 block truncate text-[13px] leading-[17px] text-white/55">{h.day_name || format(h.d, "EEEE")}</span>
      </span>
    </motion.button>
  );
}
