"use client";

import { useState } from "react";
import { format, isSameMonth } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { PartyPopper } from "lucide-react";
import { useHolidays } from "@/lib/api/hooks";
import { EmptyState, ErrorState, PageHeader, SectionTitle, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { MonthGrid, dayKey } from "@/components/shared/month-grid";
import { HolidayCard } from "@/components/dashboard/dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { fmtDate, toDate } from "@/lib/format";

export function HolidaysView() {
  const q = useHolidays(true);
  const [tab, setTab] = useState<"upcoming" | "all">("upcoming");
  const [month, setMonth] = useState(() => new Date());
  const holidays = q.data?.holidays ?? [];
  const upcoming = holidays.filter((h) => h.is_upcoming);
  const marks = new Set(holidays.map((h) => { const d = toDate(h.date); return d ? dayKey(d) : ""; }));
  const inMonth = holidays.filter((h) => { const d = toDate(h.date); return d && isSameMonth(d, month); });
  const list = tab === "upcoming" ? upcoming : holidays;

  return (
    <div>
      <PageHeader
        back="/dashboard"
        title="Holiday Calendar"
        subtitle={q.data?.holiday_list ? `${q.data.holiday_list.holiday_list_name} · ${fmtDate(q.data.holiday_list.from_date, "dd MMM yy")} – ${fmtDate(q.data.holiday_list.to_date, "dd MMM yy")}` : undefined}
      />
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Total holidays" value={q.isLoading ? "–" : holidays.length} className="from-blue-600/35 to-indigo-950/60 ring-blue-400/15" tone="text-blue-300" />
            <Stat label="Remaining" value={q.isLoading ? "–" : upcoming.length} className="from-emerald-600/30 to-emerald-950/60 ring-emerald-400/15" tone="text-emerald-300" />
          </div>

          <Surface className="p-3 sm:p-4">
            {q.isLoading ? (
              <Skeleton className="h-72 rounded-xl" />
            ) : (
              <MonthGrid month={month} onMonthChange={setMonth} marks={marks} today="fill" />
            )}
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-indigo-500" /> Today</span>
              <span className="flex items-center gap-1.5"><span className="size-3 rounded outline-dashed outline-[1.5px] -outline-offset-1 outline-rose-400" /> Holiday</span>
            </div>
            <AnimatePresence mode="popLayout" initial={false}>
              {inMonth.length > 0 && (
                <motion.ul key={format(month, "yyyy-MM")} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 space-y-1">
                  {inMonth.map((h) => (
                    <li key={h.id} className="flex items-center justify-between rounded-lg bg-rose-500/[0.07] px-2.5 py-1.5 text-xs">
                      <span className="font-medium text-rose-200">{h.holiday_name}</span>
                      <span className="text-muted-foreground">{fmtDate(h.date, "EEE, dd MMM")}</span>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </Surface>
        </div>

        <section className="min-w-0">
          <SectionTitle
            title="Holidays"
            action={
              <Segmented
                value={tab}
                onChange={setTab}
                options={[
                  { value: "upcoming", label: "Upcoming", count: upcoming.length },
                  { value: "all", label: "All", count: holidays.length },
                ]}
              />
            }
          />
          {q.isLoading && <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>}
          {q.data && list.length === 0 && <EmptyState title="No holidays" description="Your company hasn't published upcoming holidays yet." icon={<PartyPopper className="size-6" />} />}
          <div className="space-y-2">
            {list.map((h, i) => (
              <button
                key={h.id}
                type="button"
                className="block w-full text-left"
                onClick={() => { const d = toDate(h.date); if (d) setMonth(d); }}
                title="Show in calendar"
              >
                <HolidayCard index={i} name={h.holiday_name} date={h.date} day={h.day_name} muted={!h.is_upcoming} />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, className, tone }: { label: string; value: React.ReactNode; className: string; tone: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-center justify-between rounded-2xl bg-gradient-to-br px-4 py-3.5 ring-1 ${className}`}
    >
      <span className="text-[10px] font-semibold tracking-[0.14em] text-white/70 uppercase">{label}</span>
      <span className={`text-2xl font-bold tabular ${tone}`}>{value}</span>
    </motion.div>
  );
}
