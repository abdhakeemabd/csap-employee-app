"use client";

import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { useFeatures, useLeaveData } from "@/lib/api/hooks";
import type { LeaveListItem } from "@/lib/api/types";
import { EmptyState, ErrorState, PageHeader, Pill, Surface, statusTone } from "@/components/shared/page";
import { currentYM, type YM } from "@/components/shared/month-picker";
import { Button } from "@/components/ui/button";
import { BalanceCard } from "./balance-card";
import { ApplyLeaveDialog } from "./apply-leave-dialog";
import { LeaveDetail } from "./leave-detail";
import { MonthSelect } from "./month-select";
import { PillTabs } from "./pill-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn } from "@/components/motion";
import { errorMessage } from "@/lib/api/client";
import { fmtDate, toDate, toNumber } from "@/lib/format";
import { onlyCasualSick } from "@/lib/leave";

/** "24 Dec", "4–8 Jan", "28 Dec – 2 Jan". */
function dateRange(from: string, to: string) {
  const a = toDate(from);
  const b = toDate(to);
  if (!a || !b || from === to) return fmtDate(from, "d MMM");
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${fmtDate(from, "d")}–${fmtDate(to, "d MMM")}`;
  return `${fmtDate(from, "d MMM")} – ${fmtDate(to, "d MMM")}`;
}

/** Year(s) the leave allocation covers: "2026" or "2026–27". */
function periodLabel(from?: string, to?: string) {
  const a = toDate(from)?.getFullYear();
  const b = toDate(to)?.getFullYear();
  if (!a) return undefined;
  return b && b !== a ? `${a}–${String(b).slice(-2)}` : String(a);
}

function statusLabel(s: string) {
  const l = s.replace(/_/g, " ").toLowerCase();
  return l.charAt(0).toUpperCase() + l.slice(1);
}

const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

export function LeaveView() {
  const [ym, setYm] = useState<YM>(currentYM);
  const [tab, setTab] = useState<"upcoming" | "completed">("upcoming");
  const [applyOpen, setApplyOpen] = useState(false);
  const [selected, setSelected] = useState<LeaveListItem | null>(null);
  const q = useLeaveData(ym.month, ym.year);
  const features = useFeatures();
  const d = q.data;

  const cards = onlyCasualSick((d?.cards ?? []).filter((c) => c.leave_type_id !== null), (c) => c.leave_type);
  const allUsed = cards.length > 0 && cards.every((c) => toNumber(c.left) <= 0);
  const list = tab === "upcoming" ? d?.upcoming : d?.completed;
  const yearLabel = periodLabel(d?.leave_period_from, d?.leave_period_to);

  return (
    <div>
      <PageHeader
        title="Leave"
        actions={
          features.leave_request && (
            <Button variant="violet" size="xl" onClick={() => setApplyOpen(true)}>
              <Plus /> New request
            </Button>
          )
        }
      />

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[480px_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {q.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-[233px] rounded-[28px]" />)}
            {cards.map((c, i) => <BalanceCard key={c.leave_type_id} card={c} index={i} yearLabel={yearLabel} />)}
            {d && cards.length === 0 && (
              <Surface className="col-span-full p-7 text-[13px] text-white/55">{d.cards[0]?.message ?? "No leave allocation found."}</Surface>
            )}
          </div>

          {allUsed && (
            <FadeIn className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/10 p-4 text-[13px] leading-[18px] text-amber-200">
              You have used all your available leave days. You can still apply — extra days will fall under Loss of Pay (LOP).
            </FadeIn>
          )}
        </div>

        <Surface className="min-w-0 p-3 sm:p-4">
          <div className="flex flex-col gap-3 p-1 sm:flex-row sm:items-center sm:justify-between sm:p-2">
            <PillTabs
              value={tab}
              onChange={setTab}
              options={[
                { value: "upcoming", label: "Upcoming", count: d?.upcoming.length ?? 0 },
                { value: "completed", label: "Completed", count: d?.completed.length ?? 0 },
              ]}
            />
            <MonthSelect value={ym} onChange={setYm} />
          </div>

          <div className="mt-1 space-y-1">
            {q.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}
            {list && list.length === 0 && (
              <EmptyState
                className="py-8"
                title={tab === "upcoming" ? "No upcoming leave" : "Nothing here yet"}
                description="Leave starting in the selected month appears here."
                icon={<CalendarDays className="size-6" />}
              />
            )}
            {list?.map((l, i) => {
              const days = Number(l.total_leave_days);
              return (
                <FadeIn key={`${l.id}-${l.status}-${i}`} delay={Math.min(i, 8) * 0.04}>
                  <button
                    type="button"
                    onClick={() => setSelected(l)}
                    className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors outline-none hover:bg-white/[0.04] focus-visible:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-violet-400/40 sm:grid-cols-[110px_minmax(0,1fr)_110px_92px] xl:grid-cols-[110px_minmax(0,1fr)_160px_122px]"
                  >
                    <span className="hidden truncate text-[13px] leading-[17px] text-white/40 tabular sm:block">REQ-{l.id}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm leading-[18px] font-medium">
                        {l.leave_type} · {dateRange(l.from_date, l.to_date)}
                      </span>
                      <span className="block text-xs leading-[15px] text-white/40 sm:hidden">REQ-{l.id} · {plural(days)}</span>
                    </span>
                    <span className="hidden text-sm leading-[18px] text-white/55 tabular sm:block">{plural(days)}</span>
                    <span className="flex">
                      <Pill tone={statusTone(l.status_display)} className="h-7 px-3 text-xs">{statusLabel(l.status_display)}</Pill>
                    </span>
                  </button>
                </FadeIn>
              );
            })}
          </div>
        </Surface>
      </div>

      <ApplyLeaveDialog open={applyOpen} onOpenChange={setApplyOpen} />
      <LeaveDetail item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
