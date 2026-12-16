"use client";

import { useMemo, useState } from "react";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import { CalendarPlus, ChevronDown, Clock3, Fingerprint, HandCoins, ListChecks, Plus, Wifi } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useAttendanceLog, useFeatures, useFinancialHistory, useHolidays, useHome, useLeaveData, usePayslip, useRequests,
} from "@/lib/api/hooks";
import type { AnyRequest } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { HeroCard } from "./hero";
import {
  HoursWorkedCard, LeaveBalanceCard, NextHolidayCard, PayslipCard, RequestsCard, TimelineCard, UpcomingLeavesCard, YourDayCard, todayEvents,
} from "./cards";
import { ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { FadeIn } from "@/components/motion";
import { AdvanceSalaryDialog, AttendanceRequestDialog, DeletePunchDialog, PunchRequestDialog, RemoteWorkDialog } from "@/components/requests/dialogs";
import { ApplyLeaveDialog } from "@/components/leave/apply-leave-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { fmtDate, greeting, toDate } from "@/lib/format";
import { shiftPlan } from "@/lib/shift";
import { errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type Dialog = "punch" | "leave" | "remote" | "attendance" | "advance" | null;

export function Dashboard() {
  const router = useRouter();
  const { session } = useAuth();
  const home = useHome();
  const features = useFeatures();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [del, setDel] = useState<{ iso: string; label: string } | null>(null);
  const d = home.data;

  const [ym] = useState(() => {
    const n = new Date();
    const p = new Date(n.getFullYear(), n.getMonth() - 1, 1);
    return { m: n.getMonth() + 1, y: n.getFullYear(), pm: p.getMonth() + 1, py: p.getFullYear() };
  });
  const log = useAttendanceLog(ym.m, ym.y);
  const prevLog = useAttendanceLog(ym.pm, ym.py);
  const leave = useLeaveData(ym.m, ym.y);
  const prevLeave = useLeaveData(ym.pm, ym.py);
  const requests = useRequests(ym.y, ym.m, "PENDING");
  const slip = usePayslip();
  const finance = useFinancialHistory();
  const holidays = useHolidays(false);

  const today = log.data?.today;
  const entries = useMemo(
    () => [...(prevLog.data?.attendance_log.entries ?? []), ...(log.data?.attendance_log.entries ?? [])],
    [log.data, prevLog.data],
  );
  // Days taken as leave: the ERP can leave a leave day's attendance status as PRESENT/PENDING.
  const leaveDays = useMemo(() => {
    const set = new Set<string>();
    const add = (from: string, to: string) => {
      const a = toDate(from);
      const b = toDate(to) ?? a;
      if (!a || !b || b < a) return;
      for (let x = startOfDay(a); x <= b; x = addDays(x, 1)) set.add(format(x, "yyyy-MM-dd"));
    };
    for (const q of [leave.data, prevLeave.data]) {
      for (const l of [...(q?.upcoming ?? []), ...(q?.completed ?? [])]) {
        if (l.status !== "REJECTED" && l.status !== "CANCELLED") add(l.from_date, l.to_date);
      }
    }
    for (const l of d?.upcoming_leaves ?? []) add(l.from_date, l.to_date);
    return set;
  }, [leave.data, prevLeave.data, d]);
  const todayEntry = useMemo(() => {
    const t = new Date();
    return log.data?.attendance_log.entries.find((e) => {
      const dt = toDate(e.date);
      return dt && isSameDay(dt, t);
    });
  }, [log.data]);
  const events = useMemo(() => todayEvents(d, todayEntry), [d, todayEntry]);
  const plan = shiftPlan(d, { start: today?.shift_start, end: today?.shift_end, name: today?.shift_name });

  const pending = useMemo<AnyRequest[]>(() => {
    const r = requests.data;
    if (!r) return [];
    return [...r.attendance, ...r.delete_punch, ...r.remote, ...r.advance_salary]
      .filter((x) => x.status === "PENDING")
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [requests.data]);

  const upcomingHolidays = useMemo(() => {
    const list = holidays.data?.holidays.filter((h) => h.is_upcoming);
    const src = list?.length ? list : d?.upcoming_holidays ?? [];
    return [...src].sort((a, b) => (toDate(a.date)?.getTime() ?? 0) - (toDate(b.date)?.getTime() ?? 0));
  }, [holidays.data, d]);

  const firstName = (d?.employee.employee_name || session?.session_data.employee_name || session?.session_data.name || "").trim().split(/\s+/)[0];
  const moreRequests = [
    features.attendance_request && { key: "attendance" as const, label: "Attendance request", icon: Clock3 },
    features.remote_work_request && { key: "remote" as const, label: "Remote work", icon: Wifi },
    features.advance_salary_request && { key: "advance" as const, label: "Salary advance", icon: HandCoins },
  ].filter(Boolean) as { key: Exclude<Dialog, null>; label: string; icon: typeof Clock3 }[];

  const row = "grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2";
  return (
    <div>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        actions={
          <>
            {features.punch_request && (
              <Button variant="pill" size="xl" onClick={() => setDialog("punch")}>
                <Fingerprint strokeWidth={1.75} /> Punch request
              </Button>
            )}
            {features.leave_request && (
              <Button variant="pill" size="xl" onClick={() => setDialog("leave")}>
                <CalendarPlus strokeWidth={1.75} /> Leave request
              </Button>
            )}
            {moreRequests.length ? (
              <DropdownMenu>
                <DropdownMenuTrigger className={cn(buttonVariants({ variant: "violet", size: "xl" }))}>
                  <Plus strokeWidth={2} /> New request <ChevronDown className="-mr-1 size-3.5 opacity-70" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="glass w-56 rounded-2xl border border-white/[0.08] p-1.5">
                  {moreRequests.map((m) => (
                    <DropdownMenuItem key={m.key} className="h-10 gap-2.5 rounded-xl px-3 text-[13px]" onClick={() => setDialog(m.key)}>
                      <m.icon className="size-4 text-violet-300" strokeWidth={1.75} /> {m.label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator className="my-1 bg-white/[0.08]" />
                  <DropdownMenuItem className="h-10 gap-2.5 rounded-xl px-3 text-[13px]" onClick={() => router.push("/requests")}>
                    <ListChecks className="size-4 text-white/60" strokeWidth={1.75} /> All requests
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="violet" size="xl" onClick={() => router.push("/requests")}>
                <Plus strokeWidth={2} /> New request
              </Button>
            )}
          </>
        }
      />

      {home.isError && (
        <div className="mb-5">
          <ErrorState message={errorMessage(home.error)} onRetry={() => home.refetch()} />
        </div>
      )}

      <div className="flex flex-col gap-5">
        <div className={cn(row, "lg:grid-cols-[508fr_350fr_350fr]")}>
          <div className="min-w-0 md:col-span-2 lg:col-span-1">
            <HeroCard data={d} today={today} entries={entries} branch={session?.session_data.branch_name} updatedAt={home.dataUpdatedAt} loading={home.isLoading} />
          </div>
          <TimelineCard
            events={events}
            loading={home.isLoading}
            onDelete={features.delete_punch ? (e) => e.iso && setDel({ iso: e.iso, label: e.at ? fmtDate(e.at, "h:mm a") : e.time }) : undefined}
          />
          <UpcomingLeavesCard home={d} loading={home.isLoading} />
        </div>

        <div className={cn(row, "lg:grid-cols-[508fr_403fr_297fr]")}>
          <HoursWorkedCard
            entries={entries}
            leaveDays={leaveDays}
            todaySeconds={d?.total_worked_seconds ?? 0}
            requiredSeconds={plan.requiredSeconds}
            loading={log.isLoading}
          />
          <LeaveBalanceCard cards={leave.data?.cards ?? []} loading={leave.isLoading} />
          <div className="min-w-0 md:col-span-2 lg:col-span-1">
            <RequestsCard pending={pending} loading={requests.isLoading} />
          </div>
        </div>

        <div className={cn(row, "lg:grid-cols-[508fr_297fr_403fr]")}>
          <div className="min-w-0 md:col-span-2 lg:col-span-1">
            <PayslipCard slip={slip.data?.data} history={finance.data?.payment_history.data ?? []} loading={slip.isLoading} />
          </div>
          <NextHolidayCard holidays={upcomingHolidays} loading={holidays.isLoading && home.isLoading} />
          <YourDayCard home={d} today={today} updatedAt={home.dataUpdatedAt} loading={home.isLoading} />
        </div>
      </div>

      <PunchRequestDialog open={dialog === "punch"} onOpenChange={(o) => setDialog(o ? "punch" : null)} />
      <ApplyLeaveDialog open={dialog === "leave"} onOpenChange={(o) => setDialog(o ? "leave" : null)} />
      <RemoteWorkDialog open={dialog === "remote"} onOpenChange={(o) => setDialog(o ? "remote" : null)} />
      <AttendanceRequestDialog open={dialog === "attendance"} onOpenChange={(o) => setDialog(o ? "attendance" : null)} />
      <AdvanceSalaryDialog open={dialog === "advance"} onOpenChange={(o) => setDialog(o ? "advance" : null)} />
      <DeletePunchDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} punchIso={del?.iso ?? null} label={del?.label} />
    </div>
  );
}

export function HolidayCard({ name, date, day, index = 0, muted }: { name: string; date: string; day: string; index?: number; muted?: boolean }) {
  const d = toDate(date);
  return (
    <FadeIn delay={index * 0.05}>
        <Surface className={cn("flex items-center gap-3 p-3 transition-colors hover:bg-accent/50", muted && "opacity-55")}>
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-center leading-none ring-1 ring-primary/15">
            <span>
              <span className="block text-base font-bold">{d ? fmtDate(d, "dd") : "--"}</span>
              <span className="mt-0.5 block text-[9px] font-semibold tracking-wider text-violet-300 uppercase">{d ? fmtDate(d, "MMM") : ""}</span>
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold">{name}</span>
            <span className="block text-[11px] text-muted-foreground">{day}</span>
          </span>
        </Surface>
    </FadeIn>
  );
}
