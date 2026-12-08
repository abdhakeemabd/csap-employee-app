"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { CalendarClock, CircleCheck, CircleX, Clock3, Fingerprint, Hourglass, Plane, UsersRound, Wifi, WifiOff } from "lucide-react";
import { EmptyState, ErrorState, SectionTitle, StatusPill, Surface } from "@/components/shared/page";
import { StatTile } from "@/components/shared/stat";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { LeaveCard, RequestCard } from "./approvals-view";
import { ATT_STATUS_LABEL, PersonLine } from "./shared";
import { useBranchHome, useManagerFeatures } from "@/lib/api/manager-hooks";
import type { BranchLeaveRow, DashboardLeave } from "@/lib/api/manager-types";
import { errorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";

/** Dashboard leave cards carry fewer fields than branch-leaves rows; adapt so one card renders both. */
function leaveRow(l: DashboardLeave): BranchLeaveRow {
  return {
    id: l.leave_id, row_type: "LEAVE", employee_id: 0, employee_name: l.employee_name, employee_code: l.employee_id,
    initials: "", job_role_name: l.role, profile_picture: l.profile_picture, leave_type: l.leave_type, date_text: l.date_range,
    total_leave_days: "", duration_text: l.duration, reason: l.request.reason ?? "", status: "REQUESTED", rejection_reason: "",
    document: l.document, request_dates: l.request.date_text ?? "",
  };
}

export function ManagerHome() {
  const { session } = useAuth();
  const q = useBranchHome();
  const features = useManagerFeatures();
  const d = q.data;

  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;

  const o = d?.overview;
  const devices = o?.devices ?? [];
  const online = devices.filter((x) => x.is_online).length;
  const pendingCount = (d?.attendance_requests.length ?? 0) + (d?.leave_requests.length ?? 0) + (d?.cancel_leave_requests.length ?? 0);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-primary/20 sm:p-6">
        <div className="absolute -right-16 -bottom-24 size-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs text-white/75">{o?.date ?? "Today"}</p>
            <h1 className="mt-1 text-xl font-bold sm:text-2xl">{o?.branch_name ?? session?.active_branch?.name ?? "Your branch"}</h1>
            <p className="mt-1 text-xs text-white/80">
              {o ? `${o.present} of ${o.total} staff present` : "Loading today's attendance…"}
            </p>
          </div>
          {o && (
            <div className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs backdrop-blur">
              {o.has_biometric_device ? (online ? <Wifi className="size-4" /> : <WifiOff className="size-4" />) : <Fingerprint className="size-4" />}
              <span>{o.has_biometric_device ? `${online}/${o.device_count} device${o.device_count === 1 ? "" : "s"} online` : "No biometric device"}</span>
            </div>
          )}
        </div>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {!o
          ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[74px] rounded-2xl" />)
          : [
              { label: "Total staff", value: o.total, icon: <UsersRound />, tone: "text-foreground" },
              { label: "Present", value: o.present, icon: <CircleCheck />, tone: "text-success" },
              { label: "Absent", value: o.absent, icon: <CircleX />, tone: "text-destructive" },
              { label: "On leave / off", value: o.on_leave, icon: <Plane />, tone: "text-info" },
              { label: "Not marked", value: o.pending, icon: <Hourglass />, tone: "text-warning" },
            ].map((s, i) => (
              <Link key={s.label} href="/manager/attendance" className={i === 4 ? "col-span-2 sm:col-span-1" : undefined}>
                <StatTile index={i} {...s} className="h-full transition-colors hover:border-white/15" />
              </Link>
            ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle title={`Waiting for you${pendingCount ? ` · ${pendingCount}` : ""}`} href="/manager/approvals" />
          {q.isLoading ? (
            <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>
          ) : pendingCount === 0 ? (
            <Surface><EmptyState title="All caught up" description="No requests are waiting for your approval." /></Surface>
          ) : (
            <Stagger className="grid gap-3 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {d!.leave_requests.map((l) => (
                <StaggerItem key={`l-${l.leave_id}`}><LeaveCard row={leaveRow(l)} canDecide={features.leave_approve} /></StaggerItem>
              ))}
              {d!.cancel_leave_requests.map((c) => (
                <StaggerItem key={`c-${c.cancel_request_id}`}>
                  <LeaveCard
                    canDecide={features.leave_approve}
                    row={{
                      id: c.leave_application_id, row_type: "CANCEL_REQUEST", cancel_request_id: c.cancel_request_id, employee_id: c.employee.id,
                      employee_name: c.employee.name, employee_code: c.employee.employee_code, initials: c.employee.initials, job_role_name: c.employee.designation,
                      profile_picture: c.employee.profile_picture, leave_type: c.leave.leave_type, date_text: c.leave.date_text, total_leave_days: c.leave.cancel_days,
                      duration_text: c.leave.duration_text, reason: c.request.reason, status: "CANCEL_REQUESTED", status_display: "Cancel Requested",
                      rejection_reason: "", cancel_request_status: "PENDING", cancel_reason: c.request.reason, document: c.leave.document, request_dates: "",
                    }}
                  />
                </StaggerItem>
              ))}
              {d!.attendance_requests.map((r) => (
                <StaggerItem key={`${r.request_type}-${r.id}`}>
                  <RequestCard item={r} canDecide={r.request_type === "REMOTE" ? features.remote_work_request : features.attendance_approve} />
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </section>

        <div className="space-y-6">
          <section>
            <SectionTitle title="Today's attendance" href="/manager/attendance" />
            <Surface className="p-2">
              {q.isLoading ? (
                <div className="space-y-2 p-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
              ) : !d?.today_attendance.length ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">No attendance marked yet today.</p>
              ) : (
                d.today_attendance.map((a) => (
                  <Link key={a.id} href={`/manager/employees/${a.id}`} className="block rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.03]">
                    <PersonLine
                      name={a.employee_name}
                      src={a.profile_picture}
                      sub={[a.role, a.work_mode].filter(Boolean).join(" · ")}
                      right={<StatusPill status={ATT_STATUS_LABEL[a.status] ?? a.status} />}
                    />
                  </Link>
                ))
              )}
            </Surface>
          </section>

          <section>
            <SectionTitle title="Upcoming leaves" href="/manager/leaves" />
            <Surface className="p-2">
              {q.isLoading ? (
                <div className="space-y-2 p-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
              ) : !d?.upcoming_leaves.length ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">No approved leave coming up.</p>
              ) : (
                d.upcoming_leaves.map((l) => (
                  <div key={l.leave_id} className="rounded-xl px-2 py-2">
                    <PersonLine
                      name={l.employee_name}
                      src={l.profile_picture}
                      sub={`${l.leave_type} · ${l.duration}`}
                      right={<span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="size-3.5" />{l.date_range}</span>}
                    />
                  </div>
                ))
              )}
            </Surface>
          </section>

          {devices.length > 0 && (
            <section>
              <SectionTitle title="Biometric devices" />
              <Surface className="divide-y divide-white/[0.05]">
                {devices.map((dev) => (
                  <div key={dev.id} className="flex items-center gap-3 px-4 py-3">
                    <span className={`grid size-9 place-items-center rounded-xl ${dev.is_online ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive"}`}>
                      <Fingerprint className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{dev.alias || dev.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground"><Clock3 className="mr-1 inline size-3" />{dev.last_communicated_human}</p>
                    </div>
                    <StatusPill status={dev.status} />
                  </div>
                ))}
              </Surface>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
