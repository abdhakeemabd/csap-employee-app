"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronRight, Plus } from "lucide-react";
import { useFeatures, useLeaveData } from "@/lib/api/hooks";
import type { LeaveListItem } from "@/lib/api/types";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { MonthPicker, currentYM, type YM } from "@/components/shared/month-picker";
import { Segmented } from "@/components/shared/segmented";
import { BalanceCard } from "./balance-card";
import { ApplyLeaveDialog } from "./apply-leave-dialog";
import { LeaveDetail } from "./leave-detail";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn } from "@/components/motion";
import { errorMessage } from "@/lib/api/client";
import { fmtDate, toNumber } from "@/lib/format";
import { onlyCasualSick } from "@/lib/leave";

const SHORT_TONES = ["bg-primary/15 text-violet-300", "bg-success/15 text-success", "bg-warning/15 text-warning", "bg-info/15 text-info"];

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
  const typeTone = useMemo(() => {
    const m = new Map<string, string>();
    (d?.leave_types ?? []).forEach((t, i) => m.set(t.leave_name, SHORT_TONES[i % SHORT_TONES.length]));
    return m;
  }, [d?.leave_types]);

  return (
    <div>
      <PageHeader
        title="Leave"
        subtitle={d?.leave_period_from ? `Period ${fmtDate(d.leave_period_from, "dd MMM yy")} – ${fmtDate(d.leave_period_to, "dd MMM yy")}` : undefined}
        actions={<MonthPicker value={ym} onChange={setYm} allowFuture />}
      />

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:max-w-3xl">
        {q.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        {cards.map((c, i) => <BalanceCard key={c.leave_type_id} card={c} index={i} />)}
        {d && cards.length === 0 && (
          <Surface className="col-span-full p-4 text-xs text-muted-foreground">{d.cards[0]?.message ?? "No leave allocation found."}</Surface>
        )}
      </div>

      {allUsed && (
        <FadeIn className="mt-3 rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs text-warning">
          You have used all your available leave days. You can still apply — extra days will fall under Loss of Pay (LOP).
        </FadeIn>
      )}

      {features.leave_request && (
        <button
          type="button"
          onClick={() => setApplyOpen(true)}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-md shadow-primary/25 transition-colors hover:bg-primary/90 active:scale-[0.98] sm:w-auto mt-4"
        >
          <Plus className="size-4" /> Request New Leave
        </button>
      )}

      <Segmented
        className="mt-6 mb-3 w-full sm:w-fit"
        value={tab}
        onChange={setTab}
        options={[
          { value: "upcoming", label: "Upcoming", count: d?.upcoming.length },
          { value: "completed", label: "Completed", count: d?.completed.length },
        ]}
      />

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-3">
        {q.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        {list && list.length === 0 && (
          <EmptyState className="lg:col-span-2" title={tab === "upcoming" ? "No upcoming leave" : "Nothing here yet"} description="Leave starting in the selected month appears here." icon={<CalendarDays className="size-6" />} />
        )}
        {list?.map((l, i) => (
          <FadeIn key={`${l.id}-${l.status}-${i}`} delay={Math.min(i, 8) * 0.04}>
            <button type="button" onClick={() => setSelected(l)} className="w-full text-left">
              <Surface className="flex items-center gap-3 p-3 transition-all hover:border-white/10 hover:bg-accent/40">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold ${typeTone.get(l.leave_type) ?? SHORT_TONES[0]}`}>
                  {l.leave_type_short}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{l.leave_type}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {fmtDate(l.from_date, "dd MMM")}{l.to_date !== l.from_date && ` – ${fmtDate(l.to_date, "dd MMM yyyy")}`} · {Number(l.total_leave_days)} day{Number(l.total_leave_days) === 1 ? "" : "s"}
                  </span>
                </span>
                <StatusPill status={l.status_display} />
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Surface>
            </button>
          </FadeIn>
        ))}
      </div>

      <ApplyLeaveDialog open={applyOpen} onOpenChange={setApplyOpen} />
      <LeaveDetail item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
