"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { CalendarPlus, Clock3, FilePlus2, LogIn, LogOut, Mail, Phone, Power, Trash2, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useAdminEmployeeBranch, useAdminEmployeeDetail, useToggleEmployee } from "@/lib/api/admin-hooks";
import { EmptyState, ErrorState, PageHeader, Pill, SectionTitle, StatusPill, Surface } from "@/components/shared/page";
import { MonthPicker, currentYM, type YM } from "@/components/shared/month-picker";
import { Segmented } from "@/components/shared/segmented";
import { StatTile } from "@/components/shared/stat";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { ATT_STATUS_LABEL, Pager } from "./shared";
import { ProxyAdvanceDialog, ProxyAttendanceDialog, ProxyDeletePunchDialog, ProxyLeaveDialog, ProxyPunchDialog } from "./proxy-dialogs";
import { useEmployeeDetail, useManagerFeatures } from "@/lib/api/manager-hooks";
import type { AttendanceLogEntry, EmployeeDetail } from "@/lib/api/manager-types";
import { errorMessage } from "@/lib/api/client";
import { clockText, hhmm, money } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "attendance" | "leave" | "salary";
type Dialog = null | "punch" | "pair" | "leave" | "advance";

/**
 * Employee profile with attendance, leave and salary tabs.
 * `manager`: branch app data + acting on the employee's behalf. `admin`: company app data + activate/deactivate.
 */
export function EmployeeDetailView({ id, mode = "manager" }: { id: number; mode?: "manager" | "admin" }) {
  const isAdmin = mode === "admin";
  const backHref = isAdmin ? "/admin/employees" : "/manager/employees";
  const [ym, setYm] = useState<YM>(currentYM);
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<Tab>("attendance");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pairDate, setPairDate] = useState<string | undefined>();
  const [del, setDel] = useState<{ iso: string; label: string } | null>(null);
  const mq = useEmployeeDetail(isAdmin ? 0 : id, ym.month, ym.year, page);
  const branchQ = useAdminEmployeeBranch(isAdmin ? id : 0);
  const aq = useAdminEmployeeDetail(isAdmin ? (branchQ.data?.employee_branch ?? 0) : 0, id, ym.month, ym.year, page);
  const toggle = useToggleEmployee();
  const q = isAdmin ? (branchQ.isError ? branchQ : aq) : mq;
  const f = useManagerFeatures(!isAdmin);
  const d = isAdmin ? aq.data : mq.data;
  const p = d?.profile;
  const name = p?.employee_name ?? "Employee";
  const active = !!d && !d.is_deactivated;

  const actions = [
    { key: "punch" as const, label: "Add punch", icon: Clock3, on: f.punch_requests },
    { key: "pair" as const, label: "Attendance request", icon: FilePlus2, on: f.attendance_requests },
    { key: "leave" as const, label: "Apply leave", icon: CalendarPlus, on: f.leave_requests },
    { key: "advance" as const, label: "Advance salary", icon: WalletCards, on: f.advance_salary_request },
  ].filter((a) => a.on);

  if (q.isError) {
    return (
      <div>
        <PageHeader title="Employee" back={backHref} />
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Employee" back={backHref} actions={<MonthPicker value={ym} onChange={(v) => { setYm(v); setPage(1); }} />} />
      {isAdmin && branchQ.isSuccess && !branchQ.data.employee_branch && (
        <p className="mb-4 rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs text-warning">This employee has no branch, so attendance details aren&apos;t available.</p>
      )}

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative mb-5 overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-primary/20 sm:p-6">
        <div className="absolute -right-16 -bottom-24 size-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <UserAvatar name={name} src={p?.profile_picture} className="size-16 text-lg ring-4 ring-white/25 ring-offset-0" />
          <div className="min-w-0 flex-1">
            {!p ? <Skeleton className="h-7 w-44 bg-white/20" /> : <p className="truncate text-xl font-bold capitalize sm:text-2xl">{name.toLowerCase()}</p>}
            <p className="mt-0.5 text-sm text-white/80">{[p?.employee_id, p?.job_role_name].filter(Boolean).join(" · ") || "—"}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/75">
              {p?.contact_number && <a href={`tel:${p.contact_number}`} className="flex items-center gap-1 hover:text-white"><Phone className="size-3.5" />{p.contact_number}</a>}
              {p?.email && <a href={`mailto:${p.email}`} className="flex min-w-0 items-center gap-1 hover:text-white"><Mail className="size-3.5" /><span className="truncate">{p.email}</span></a>}
              {p?.date_of_joining && <span>Joined {p.date_of_joining}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:flex-col sm:items-end">
            {d?.is_deactivated && <Pill tone="danger" className="bg-white/90">Inactive</Pill>}
            {d?.is_remote && <Pill tone="info" className="bg-white/90">Remote today</Pill>}
            {isAdmin && d && (
              <ConfirmDialog
                title={d.is_deactivated ? "Activate this employee?" : "Deactivate this employee?"}
                description={
                  d.is_deactivated
                    ? <>{name} will be able to sign in and mark attendance again.</>
                    : <>{name} won&apos;t be able to sign in. Branch-manager access and assigned branches are removed.</>
                }
                confirmLabel={d.is_deactivated ? "Activate" : "Deactivate"}
                destructive={!d.is_deactivated}
                icon={<Power />}
                triggerClassName="w-auto"
                onConfirm={() =>
                  toggle.mutateAsync(id).then(
                    (r) => { toast.success(r.message); },
                    (e) => { toast.error(errorMessage(e)); throw e; },
                  )
                }
              >
                <span className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-medium backdrop-blur hover:bg-white/25">
                  <Power className="size-3.5" /> {d.is_deactivated ? "Activate" : "Deactivate"}
                </span>
              </ConfirmDialog>
            )}
          </div>
        </div>
      </motion.div>

      {!isAdmin && active && actions.length > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {actions.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => { setPairDate(undefined); setDialog(a.key); }}
              className="flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-card px-3 py-3 text-left text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-violet-300"><a.icon className="size-4" /></span>
              {a.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="space-y-5">
          <Today d={d} />
          <Summary d={d} />
        </div>
        <div>
          <Segmented
            className="mb-3"
            value={tab}
            onChange={setTab}
            options={[
              { value: "attendance", label: "Attendance log" },
              { value: "leave", label: "Leave" },
              { value: "salary", label: "Salary" },
            ]}
          />
          {!d ? (
            <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
          ) : tab === "attendance" ? (
            <>
              <AttendanceLog
                items={d.attendance.attendance_log.page.items}
                canDelete={active && f.delete_punch_requests}
                canRequest={active && f.attendance_requests}
                onDelete={(iso, label) => setDel({ iso, label })}
                onRequest={(date) => { setPairDate(date); setDialog("pair"); }}
              />
              <Pager page={d.attendance.attendance_log.page.number} totalPages={d.attendance.attendance_log.page.num_pages} onPage={setPage} />
            </>
          ) : tab === "leave" ? (
            <LeaveTabView d={d} />
          ) : (
            <SalaryTab d={d} />
          )}
        </div>
      </div>

      {p && !isAdmin && (
        <>
          <ProxyPunchDialog open={dialog === "punch"} onOpenChange={(o) => !o && setDialog(null)} empId={p.id} empName={name} />
          <ProxyAttendanceDialog key={pairDate ?? "new"} open={dialog === "pair"} onOpenChange={(o) => !o && setDialog(null)} empId={p.id} empName={name} date={pairDate} />
          <ProxyLeaveDialog open={dialog === "leave"} onOpenChange={(o) => !o && setDialog(null)} empId={p.id} empName={name} />
          <ProxyAdvanceDialog open={dialog === "advance"} onOpenChange={(o) => !o && setDialog(null)} empId={p.id} empName={name} />
          <ProxyDeletePunchDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} empId={p.id} empName={name} punchIso={del?.iso ?? null} label={del?.label} />
        </>
      )}
    </div>
  );
}

function Today({ d }: { d?: EmployeeDetail }) {
  const t = d?.attendance.today;
  const tl = d?.today_timeline;
  return (
    <section>
      <SectionTitle title="Today" action={t?.status ? <StatusPill status={t.status_display ?? ATT_STATUS_LABEL[t.status]} /> : undefined} />
      <Surface className="p-4">
        {!t ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{t.date_display}{t.shift_name ? ` · ${t.shift_name} (${t.shift_start}–${t.shift_end})` : ""}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-background/50 py-2.5">
                <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><LogIn className="size-3 text-success" />In</p>
                <p className="mt-0.5 text-sm font-semibold tabular">{clockText(t.check_in) ?? "--:--"}</p>
              </div>
              <div className="rounded-xl bg-background/50 py-2.5">
                <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><LogOut className="size-3 text-destructive" />Out</p>
                <p className="mt-0.5 text-sm font-semibold tabular">{clockText(t.check_out) ?? "--:--"}</p>
              </div>
              <div className="rounded-xl bg-background/50 py-2.5">
                <p className="text-[11px] text-muted-foreground">Worked</p>
                <p className="mt-0.5 text-sm font-semibold tabular">{tl ? hhmm(tl.total_worked_seconds) : t.worked_hours}</p>
              </div>
            </div>
            {tl?.is_currently_in && (
              <p className="mt-3 flex items-center gap-2 text-xs text-success">
                <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" /><span className="relative inline-flex size-2 rounded-full bg-success" /></span>
                Currently checked in{t.work_mode ? ` · ${t.work_mode}` : ""}
              </p>
            )}
          </>
        )}
      </Surface>
    </section>
  );
}

function Summary({ d }: { d?: EmployeeDetail }) {
  const s = d?.attendance.month_summary;
  const tiles = s
    ? [
        { label: "Present", value: s.days_present, tone: "text-success" },
        { label: "Absent", value: s.days_absent, tone: "text-destructive" },
        { label: "Late", value: s.days_late, tone: "text-warning" },
        { label: "Half day", value: s.days_half_day, tone: "text-warning" },
        { label: "On leave", value: s.days_on_leave, tone: "text-info" },
        { label: "Hours", value: s.total_hours, tone: "text-foreground" },
      ]
    : [];
  return (
    <section>
      <SectionTitle title={s ? `Summary · ${s.month_display}` : "Summary"} />
      <div className="grid grid-cols-3 gap-2">
        {!s ? [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[68px] rounded-2xl" />) : tiles.map((t, i) => <StatTile key={t.label} index={i} {...t} />)}
      </div>
    </section>
  );
}

function AttendanceLog({
  items, canDelete, canRequest, onDelete, onRequest,
}: { items: AttendanceLogEntry[]; canDelete: boolean; canRequest: boolean; onDelete: (iso: string, label: string) => void; onRequest: (date: string) => void }) {
  if (!items.length) return <EmptyState title="No attendance this month" />;
  return (
    <div className="space-y-2">
      {items.map((e) => (
        <Surface key={e.date} className="p-3">
          <div className="flex items-center gap-3">
            <div className="grid w-11 shrink-0 place-items-center rounded-xl bg-background/60 py-1.5 text-center">
              <span className="text-[10px] text-muted-foreground uppercase">{e.day_name}</span>
              <span className="text-base leading-tight font-bold">{e.date.slice(8)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[13px] font-semibold tabular">
                {e.worked_hours} hr
                {e.is_regularized && <Pill tone="info">Regularised</Pill>}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{[e.work_mode, e.shift_name].filter(Boolean).join(" · ") || "—"}</p>
            </div>
            <StatusPill status={e.status_display || ATT_STATUS_LABEL[e.status]} />
          </div>
          {e.punches.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 pl-14">
              {e.punches.flatMap((pp) =>
                [
                  pp.clock_in && { t: pp.clock_in, iso: pp.clock_in_iso, kind: "In" as const, id: `${pp.id}-in` },
                  pp.clock_out && { t: pp.clock_out, iso: pp.clock_out_iso, kind: "Out" as const, id: `${pp.id}-out` },
                ].filter(Boolean) as { t: string; iso: string | null; kind: "In" | "Out"; id: string }[],
              ).map((x) => (
                <span key={x.id} className={cn("inline-flex items-center gap-1 rounded-lg bg-background/60 py-1 pr-1 pl-2 text-[11px] tabular", !(canDelete && x.iso) && "pr-2")}>
                  {x.kind === "In" ? <LogIn className="size-3 text-success" /> : <LogOut className="size-3 text-destructive" />}
                  {x.t}
                  {canDelete && x.iso && (
                    <button
                      type="button"
                      aria-label={`Delete ${x.t} punch`}
                      onClick={() => onDelete(x.iso!, `${x.t} on ${e.date_display}`)}
                      className="grid size-5 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
          {canRequest && ["ABSENT", "PENDING", "HALF_DAY", "UNDER_TIME", "LATE"].includes(e.status) && (
            <button type="button" onClick={() => onRequest(e.date)} className="mt-2 ml-14 text-[11px] font-medium text-violet-300 hover:text-white">
              + Regularise this day
            </button>
          )}
        </Surface>
      ))}
    </div>
  );
}

function LeaveTabView({ d }: { d: EmployeeDetail }) {
  const { balance_cards, requests } = d.leave;
  return (
    <div className="space-y-4">
      {balance_cards.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {balance_cards.map((b) => (
            <Surface key={b.leave_code || b.leave_type} className="p-3">
              <p className="truncate text-[11px] text-muted-foreground">{b.leave_type}</p>
              <p className="mt-1 text-lg font-semibold tabular">{b.left}<span className="text-xs font-normal text-muted-foreground"> / {b.total} left</span></p>
              <Progress value={b.total ? (b.used / b.total) * 100 : 0} className="mt-2 h-1.5" />
            </Surface>
          ))}
        </div>
      )}
      {!requests.length ? (
        <EmptyState title="No leave this month" />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Surface key={r.id} className="p-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">{r.leave_type} <span className="font-normal text-muted-foreground">· {r.duration}</span></p>
                  <p className="text-[11px] text-muted-foreground">{r.date_range}</p>
                </div>
                <StatusPill status={r.status_display || r.status} />
              </div>
              {r.reason && <p className="mt-2 line-clamp-2 text-xs text-foreground/80">“{r.reason}”</p>}
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}

function SalaryTab({ d }: { d: EmployeeDetail }) {
  const c = d.salary.net_salary_card;
  return (
    <div className="space-y-4">
      {c ? (
        <Surface className="p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Net pay · {c.month} {c.year}</p>
            {c.is_estimated && <Pill tone="warning">Estimated</Pill>}
          </div>
          <p className="mt-1 text-2xl font-bold tabular">{money(c.net_pay)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-success/10 px-3 py-2"><p className="text-muted-foreground">Earnings</p><p className="font-semibold text-success tabular">{money(c.total_earnings)}</p></div>
            <div className="rounded-xl bg-destructive/10 px-3 py-2"><p className="text-muted-foreground">Deductions</p><p className="font-semibold text-destructive tabular">{money(c.total_deductions)}</p></div>
          </div>
        </Surface>
      ) : (
        <Surface><EmptyState title="No salary data" description={d.salary.message ?? "Salary isn't set up for this employee."} /></Surface>
      )}
      <div>
        <SectionTitle title="Payment history" />
        {!d.salary.payment_history.length ? (
          <p className="rounded-2xl border border-white/[0.06] bg-card px-4 py-6 text-center text-xs text-muted-foreground">No payments yet.</p>
        ) : (
          <Surface className="divide-y divide-white/[0.05]">
            {d.salary.payment_history.map((h) => (
              <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium">{h.salary_type_display} · {h.month_year}</p>
                  <p className="text-[11px] text-muted-foreground">{h.payment_date || "Not paid yet"}</p>
                </div>
                <span className="text-sm font-semibold tabular">{money(h.amount)}</span>
                <StatusPill status={h.status} />
              </div>
            ))}
          </Surface>
        )}
      </div>
    </div>
  );
}
