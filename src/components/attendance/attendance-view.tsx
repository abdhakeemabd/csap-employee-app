"use client";

import { useMemo, useState } from "react";
import { isAfter, isSameDay, startOfDay } from "date-fns";
import { CalendarCheck2, Clock3, House, Wifi } from "lucide-react";
import { useAttendanceLog, useFeatures, useHolidays, useHome, useRemoteRequests } from "@/lib/api/hooks";
import { PageHeader, EmptyState, ErrorState, Pill, StatusPill, Surface } from "@/components/shared/page";
import { currentYM, type YM } from "@/components/shared/month-picker";
import { DayCard } from "./day-card";
import { CheckoutHero } from "./checkout-hero";
import { MonthSummary } from "./month-summary";
import { MonthSwitcher } from "./month-switcher";
import { AttendanceCalendar } from "./attendance-calendar";
import { statusKind } from "./utils";
import { AttendanceRequestDialog, DeletePunchDialog, PunchRequestDialog, RemoteWorkDialog } from "@/components/requests/dialogs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { clockText, fmtDate, toDate } from "@/lib/format";
import { estimateLeave, shiftPlan } from "@/lib/shift";
import { useSecondTick } from "@/lib/use-second-tick";

/** Rows shown before "Show all" so the log card lines up with the calendar. */
const LOG_PREVIEW = 8;

export function AttendanceView() {
  const [ym, setYm] = useState<YM>(currentYM);
  const q = useAttendanceLog(ym.month, ym.year);
  const remote = useRemoteRequests();
  const home = useHome();
  const holidays = useHolidays(true);
  // Ticks exactly when the hero's seconds roll over (anchored on the home fetch the countdown is based on).
  const now = useSecondTick(home.dataUpdatedAt, Date.now);
  const features = useFeatures();
  const [punchOpen, setPunchOpen] = useState(false);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [reqDate, setReqDate] = useState<string | null>(null);
  const [del, setDel] = useState<{ iso: string; label: string } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const d = q.data;
  const s = d?.month_summary;
  const today = d?.today;
  // The log clears check_out while checked back in: fall back to today's last OUT punch.
  const lastOutPunch = home.data?.punches
    .filter((p) => p.type === "OUT")
    .map((p) => toDate(p.time_iso))
    .filter((v): v is Date => !!v)
    .sort((a, b) => b.getTime() - a.getTime())[0];
  const checkOutText = clockText(today?.check_out) ?? (lastOutPunch ? fmtDate(lastOutPunch, "hh:mm a").toLowerCase() : null);
  // Same numbers as the dashboard's leave-time card.
  const plan = home.data && today ? shiftPlan(home.data, { start: today.shift_start, end: today.shift_end, name: today.shift_name }) : null;
  const est = home.data && plan && today ? estimateLeave(home.data, plan, now, home.dataUpdatedAt, today.check_in_iso) : null;

  const entries = useMemo(() => d?.attendance_log.entries ?? [], [d]);
  const workingDays = useMemo(() => {
    if (!d) return null;
    const end = startOfDay(new Date());
    return entries.filter((e) => {
      const day = toDate(e.date);
      if (!day || isAfter(day, end)) return false;
      return !["off", "holiday", "leave"].includes(statusKind(e.status));
    }).length;
  }, [d, entries]);
  const leaves = useMemo(() => (home.data?.upcoming_leaves ?? []).map((l) => ({ from: l.from_date, to: l.to_date })), [home.data]);
  const holidayDates = useMemo(() => (holidays.data?.holidays ?? []).map((h) => h.date), [holidays.data]);

  const visible = showAll ? entries : entries.slice(0, LOG_PREVIEW);
  const monthTitle = fmtDate(new Date(ym.year, ym.month - 1, 1), "MMMM yyyy");
  const punchItems = d?.punch_requests.items ?? [];
  const remoteItems = features.remote_work_request ? remote.data?.data ?? [] : [];

  return (
    <div>
      <PageHeader
        title="Attendance"
        actions={
          <>
            <MonthSwitcher value={ym} onChange={(v) => { setYm(v); setShowAll(false); }} />
            {features.remote_work_request && (
              <Button variant="violet" size="xl" onClick={() => setRemoteOpen(true)}>
                <House strokeWidth={1.75} /> Request remote work
              </Button>
            )}
          </>
        }
      />

      {q.isError && <div className="mb-5"><ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} /></div>}

      {/* Row 1: today's countdown + month summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,508fr)_minmax(0,720fr)]">
        <CheckoutHero
          today={today}
          plan={plan}
          est={est}
          now={now}
          loading={q.isLoading}
          checkOutText={checkOutText}
          canPunch={features.punch_request}
          onPunch={() => setPunchOpen(true)}
        />
        <MonthSummary title={monthTitle} summary={s} workingDays={workingDays} loading={q.isLoading} />
      </div>

      {/* Row 2: calendar + daily log */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,508fr)_minmax(0,720fr)]">
        <AttendanceCalendar year={ym.year} month={ym.month} entries={entries} holidays={holidayDates} leaves={leaves} loading={q.isLoading} />

        <Surface className="min-w-0 p-2 sm:p-4">
          <div className="flex min-h-[58px] items-center justify-between gap-3 px-3">
            <h2 className="text-[15px] leading-[19px] font-semibold">Daily log</h2>
            {features.attendance_request && (
              <Button variant="pill" className="h-[38px] px-[17px] text-[13px]" onClick={() => setReqDate(fmtDate(new Date(), "yyyy-MM-dd"))}>
                Request regularization
              </Button>
            )}
          </div>
          <div className="space-y-1">
            {q.isLoading && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}
            {d && entries.length === 0 && (
              <EmptyState title="No attendance yet" description={`Nothing recorded for ${d.attendance_log.month_display}.`} icon={<CalendarCheck2 className="size-6" />} />
            )}
            {visible.map((e, i) => {
              const day = toDate(e.date);
              const inProgress = !!today?.is_working && !!day && isSameDay(day, new Date());
              return (
                <DayCard
                  key={e.date}
                  entry={e}
                  index={i}
                  inProgress={inProgress}
                  liveWorked={inProgress && est?.state === "working" ? est.worked : null}
                  canDelete={features.delete_punch}
                  canRequest={features.attendance_request}
                  onDelete={(iso, label) => setDel({ iso, label })}
                  onRequest={(date) => setReqDate(date)}
                />
              );
            })}
          </div>
          {entries.length > LOG_PREVIEW && (
            <div className="mt-2 flex justify-center pb-1">
              <Button variant="pill" className="h-[38px] px-[17px] text-[13px]" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show less" : `Show all ${entries.length} days`}
              </Button>
            </div>
          )}
        </Surface>
      </div>

      {/* Row 3: requests raised from this page (only when there are any) */}
      {(punchItems.length > 0 || remoteItems.length > 0) && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {punchItems.length > 0 && (
            <Surface className="min-w-0 p-5 sm:p-7">
              <div className="mb-4 flex items-center gap-2">
                <h2 className="text-[15px] leading-[19px] font-semibold">Punch requests</h2>
                {(d?.punch_requests.pending_count ?? 0) > 0 && <Pill tone="warning">{d?.punch_requests.pending_count} pending</Pill>}
              </div>
              <div className="space-y-2">
                {punchItems.map((r) => (
                  <div key={r.id} className="tile flex items-center gap-3 p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-violet-400/16 text-violet-300"><Clock3 className="size-4" strokeWidth={1.75} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{r.date_display ?? "—"} <span className="text-xs font-normal text-white/55">· {r.category_display}</span></p>
                      <p className="truncate text-xs text-white/55">
                        {clockText(r.clock_in) ?? "--"} → {clockText(r.clock_out) ?? "--"}
                        {r.request_note && <span> · {r.request_note}</span>}
                      </p>
                      {r.admins_note && <p className="mt-0.5 truncate text-[11px] text-white/50">Admin: {r.admins_note}</p>}
                    </div>
                    <StatusPill status={r.status_display} />
                  </div>
                ))}
              </div>
            </Surface>
          )}
          {remoteItems.length > 0 && (
            <Surface className="min-w-0 p-5 sm:p-7">
              <h2 className="mb-4 text-[15px] leading-[19px] font-semibold">Remote work</h2>
              <div className="space-y-2">
                {remoteItems.map((r) => (
                  <div key={r.id} className="tile flex items-center gap-3 p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-blue-300/12 text-blue-300"><Wifi className="size-4" strokeWidth={1.75} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {fmtDate(r.start_date, "dd MMM")}{r.end_date !== r.start_date && ` – ${fmtDate(r.end_date, "dd MMM yyyy")}`}
                        <span className="text-xs font-normal text-white/55"> · {Number(r.actual_remote_days || r.total_days)} day(s)</span>
                      </p>
                      {r.reason && <p className="truncate text-xs text-white/55">{r.reason}</p>}
                      {r.admins_note && <p className="mt-0.5 truncate text-[11px] text-white/50">Admin: {r.admins_note}</p>}
                    </div>
                    <StatusPill status={r.status} />
                  </div>
                ))}
              </div>
            </Surface>
          )}
        </div>
      )}

      <PunchRequestDialog open={punchOpen} onOpenChange={setPunchOpen} />
      <RemoteWorkDialog open={remoteOpen} onOpenChange={setRemoteOpen} />
      <AttendanceRequestDialog open={!!reqDate} onOpenChange={(o) => !o && setReqDate(null)} date={reqDate ?? undefined} />
      <DeletePunchDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} punchIso={del?.iso ?? null} label={del?.label} />
    </div>
  );
}
