"use client";

import { useEffect, useState } from "react";
import { CalendarCheck2, Coffee, CalendarX2, Clock3, Hourglass, PlaneTakeoff, Plus, Timer, Wifi } from "lucide-react";
import { useAttendanceLog, useFeatures, useHome, useRemoteRequests } from "@/lib/api/hooks";
import { PageHeader, EmptyState, ErrorState, StatusPill, Surface } from "@/components/shared/page";
import { MonthPicker, currentYM, type YM } from "@/components/shared/month-picker";
import { Segmented } from "@/components/shared/segmented";
import { StatTile } from "@/components/shared/stat";
import { DayCard } from "./day-card";
import { AttendanceRequestDialog, DeletePunchDialog, PunchRequestDialog, RemoteWorkDialog } from "@/components/requests/dialogs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { clockText, fmtDate, toDate } from "@/lib/format";
import { dur, estimateLeave, shiftPlan } from "@/lib/shift";

type Tab = "log" | "requests" | "remote";

export function AttendanceView() {
  const [ym, setYm] = useState<YM>(currentYM);
  const [tab, setTab] = useState<Tab>("log");
  const q = useAttendanceLog(ym.month, ym.year);
  const remote = useRemoteRequests();
  const home = useHome();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const features = useFeatures();
  const [punchOpen, setPunchOpen] = useState(false);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [reqDate, setReqDate] = useState<string | null>(null);
  const [del, setDel] = useState<{ iso: string; label: string } | null>(null);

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
  // Total break today: same numbers as the dashboard's leave-time card.
  const est = home.data && today
    ? estimateLeave(home.data, shiftPlan(home.data, { start: today.shift_start, end: today.shift_end, name: today.shift_name }), now, home.dataUpdatedAt, today.check_in_iso)
    : null;
  const breakText = est && "breakTaken" in est ? dur(est.breakTaken) : null;
  const requestsCount = d?.punch_requests.pending_count ?? 0;

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "log", label: "Daily log" },
    { value: "requests", label: "Punch requests", count: requestsCount },
  ];
  if (features.remote_work_request) tabs.push({ value: "remote", label: "Remote work" });

  return (
    <div>
      <PageHeader
        title="Attendance"
        subtitle={today ? `${today.date_display} · ${today.shift_display ?? "No shift assigned"}` : undefined}
        actions={<MonthPicker value={ym} onChange={setYm} />}
      />

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      {/* Today + summary */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-4">
        <Surface className="relative min-w-0 overflow-hidden p-4 sm:p-5">
          <div className="pointer-events-none absolute -top-20 -right-20 size-48 rounded-full bg-primary/20 blur-3xl" />
          <p className="text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">Today</p>
          {q.isLoading ? (
            <Skeleton className="mt-3 h-16 rounded-xl" />
          ) : today ? (
            <>
              <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                <p className="text-3xl font-bold tabular">{today.worked_hours}<span className="ml-1 text-sm font-medium text-muted-foreground">hr</span></p>
                {today.status_display && <StatusPill status={today.status_display} className="normal-case" />}
                {today.is_working && <span className="flex items-center gap-1.5 text-[11px] text-success"><span className="size-1.5 animate-pulse rounded-full bg-success" /> Working now</span>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Mini label="Check in" value={clockText(today.check_in) ?? "--:--"} />
                <Mini label={today.is_working && checkOutText ? "Last check out" : "Check out"} value={checkOutText ?? "--:--"} />
                <Mini label="Total break" value={breakText ?? "--"} icon={<Coffee className="size-3 text-warning" />} />
                <Mini label="Mode" value={today.work_mode || "—"} icon={today.is_remote ? <Wifi className="size-3 text-info" /> : undefined} />
              </div>
            </>
          ) : null}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
            {features.punch_request && (
              <Button onClick={() => setPunchOpen(true)} className="h-9 rounded-lg bg-primary px-3 text-xs sm:text-[13px]">
                <Plus /> Punch<span className="hidden sm:inline"> request</span>
              </Button>
            )}
            {features.attendance_request && (
              <Button variant="secondary" onClick={() => setReqDate(fmtDate(new Date(), "yyyy-MM-dd"))} className="h-9 rounded-lg px-3 text-xs sm:text-[13px]">
                <CalendarCheck2 /> <span className="sm:hidden">Request</span><span className="hidden sm:inline">Attendance request</span>
              </Button>
            )}
            {features.remote_work_request && (
              <Button variant="secondary" onClick={() => setRemoteOpen(true)} className="h-9 rounded-lg px-3 text-xs sm:text-[13px]">
                <Wifi /> Remote<span className="hidden sm:inline"> work</span>
              </Button>
            )}
          </div>
        </Surface>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <StatTile index={0} label="Present" value={s?.days_present ?? "–"} icon={<CalendarCheck2 />} tone="text-success" />
          <StatTile index={1} label="Absent" value={s?.days_absent ?? "–"} icon={<CalendarX2 />} tone="text-destructive" />
          <StatTile index={2} label="Late" value={s?.days_late ?? "–"} icon={<Clock3 />} tone="text-warning" />
          <StatTile index={3} label="Half day" value={s?.days_half_day ?? "–"} icon={<Hourglass />} tone="text-amber-300" />
          <StatTile index={4} label="On leave" value={s?.days_on_leave ?? "–"} icon={<PlaneTakeoff />} tone="text-info" />
          <StatTile index={5} label="Hours" value={s?.total_hours ?? "–"} icon={<Timer />} tone="text-violet-300" />
        </div>
      </div>

      <Segmented className="mt-6 mb-3 w-full sm:w-fit" value={tab} onChange={setTab} options={tabs} />

      {tab === "log" && (
        <div className="space-y-2">
          {q.isLoading && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
          {d && d.attendance_log.entries.length === 0 && <EmptyState title="No attendance yet" description={`Nothing recorded for ${d.attendance_log.month_display}.`} icon={<CalendarCheck2 className="size-6" />} />}
          {d?.attendance_log.entries.map((e, i) => (
            <DayCard
              key={e.date}
              entry={e}
              index={i}
              defaultOpen={i === 0}
              canDelete={features.delete_punch}
              canRequest={features.attendance_request}
              onDelete={(iso, label) => setDel({ iso, label })}
              onRequest={(date) => setReqDate(date)}
            />
          ))}
        </div>
      )}

      {tab === "requests" && (
        <div className="space-y-2">
          {d && d.punch_requests.items.length === 0 && <EmptyState title="No punch requests" description="Requests you raise will show up here." />}
          {d?.punch_requests.items.map((r, i) => (
            <Surface key={r.id} className="flex items-center gap-3 p-3 sm:p-4" style={{ animationDelay: `${i * 30}ms` }}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-violet-300"><Clock3 className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{r.date_display ?? "—"} <span className="text-xs font-normal text-muted-foreground">· {r.category_display}</span></p>
                <p className="truncate text-xs text-muted-foreground">
                  {clockText(r.clock_in) ?? "--"} → {clockText(r.clock_out) ?? "--"}
                  {r.request_note && <span> · {r.request_note}</span>}
                </p>
                {r.admins_note && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">Admin: {r.admins_note}</p>}
              </div>
              <StatusPill status={r.status_display} />
            </Surface>
          ))}
        </div>
      )}

      {tab === "remote" && (
        <div className="space-y-2">
          {remote.isLoading && <Skeleton className="h-16 rounded-2xl" />}
          {remote.data && remote.data.data.length === 0 && (
            <EmptyState title="No remote work requests" icon={<Wifi className="size-6" />} action={<Button className="rounded-xl" onClick={() => setRemoteOpen(true)}>Request remote work</Button>} />
          )}
          {remote.data?.data.map((r) => (
            <Surface key={r.id} className="flex items-center gap-3 p-3 sm:p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-info/15 text-info"><Wifi className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">
                  {fmtDate(r.start_date, "dd MMM")}{r.end_date !== r.start_date && ` – ${fmtDate(r.end_date, "dd MMM yyyy")}`}
                  <span className="text-xs font-normal text-muted-foreground"> · {Number(r.actual_remote_days || r.total_days)} day(s)</span>
                </p>
                {r.reason && <p className="truncate text-xs text-muted-foreground">{r.reason}</p>}
                {r.admins_note && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">Admin: {r.admins_note}</p>}
              </div>
              <StatusPill status={r.status} />
            </Surface>
          ))}
        </div>
      )}

      <PunchRequestDialog open={punchOpen} onOpenChange={setPunchOpen} />
      <RemoteWorkDialog open={remoteOpen} onOpenChange={setRemoteOpen} />
      <AttendanceRequestDialog open={!!reqDate} onOpenChange={(o) => !o && setReqDate(null)} date={reqDate ?? undefined} />
      <DeletePunchDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} punchIso={del?.iso ?? null} label={del?.label} />
    </div>
  );
}

function Mini({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/[0.04] px-2.5 py-2">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] font-semibold tabular">{icon}{value}</p>
    </div>
  );
}
