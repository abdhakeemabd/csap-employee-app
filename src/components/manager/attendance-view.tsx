"use client";

import Link from "next/link";
import { useState } from "react";
import { format } from "date-fns";
import { LogIn, LogOut } from "lucide-react";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { DateField } from "@/components/shared/pickers";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { ATT_STATUS_LABEL, Pager, PersonLine, SearchBox, useDebounced } from "./shared";
import { useBranchAttendance, useBranchEmployees } from "@/lib/api/manager-hooks";
import { errorMessage } from "@/lib/api/client";
import { fmtTime } from "@/lib/format";

const STATUS = [
  { value: "", label: "All" },
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "on_leave", label: "On leave" },
  { value: "pending", label: "Not marked" },
];

export function ManagerAttendance() {
  const today = format(new Date(), "yyyy-MM-dd");
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const att = useBranchAttendance({ date, status, q, page });
  // branch-attendance returns the attendance-log id and the employee CODE; map code → profile id for links.
  const staff = useBranchEmployees({ status: "ALL", q: "", page: 1 });
  const idByCode = new Map((staff.data?.employees ?? []).map((e) => [e.employee_id, e.id]));

  const rows = att.data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Attendance"
        subtitle="Daily attendance for your branch"
        actions={<div className="w-40"><DateField max={today} value={date} onChange={(v) => { setDate(v || today); setPage(1); }} /></div>}
      />
      <Segmented className="mb-3" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={STATUS} />
      <SearchBox className="mb-4" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, ID or role" />

      {att.isLoading ? (
        <div className="grid gap-2 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[72px] rounded-2xl" />)}</div>
      ) : att.isError ? (
        <ErrorState message={errorMessage(att.error)} onRetry={() => att.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No attendance found" description={`Nothing recorded for ${format(new Date(date), "dd MMM yyyy")} with this filter.`} />
      ) : (
        <>
          <p className="mb-2 text-xs text-muted-foreground">{att.data?.total_items} record{att.data?.total_items === 1 ? "" : "s"}</p>
          <Stagger className="grid gap-2 md:grid-cols-2">
            {rows.map((r) => {
              const empId = idByCode.get(r.employee_id);
              const body = (
                <Surface className="p-3 transition-colors hover:border-white/15">
                  <PersonLine
                    name={r.employee_name}
                    src={r.profile_picture}
                    sub={[r.employee_id, r.job_role_name, r.work_mode].filter(Boolean).join(" · ")}
                    right={<StatusPill status={r.status_display || ATT_STATUS_LABEL[r.status]} />}
                  />
                  <div className="mt-2.5 flex items-center gap-4 pl-[52px] text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1"><LogIn className="size-3.5 text-success" />{r.first_in ? fmtTime(r.first_in) : "--:--"}</span>
                    <span className="flex items-center gap-1"><LogOut className="size-3.5 text-destructive" />{r.last_out ? fmtTime(r.last_out) : "--:--"}</span>
                    {r.shift_name && <span className="truncate">{r.shift_name}{r.shift_start ? ` · ${r.shift_start}–${r.shift_end}` : ""}</span>}
                  </div>
                </Surface>
              );
              return (
                <StaggerItem key={r.id}>
                  {empId ? <Link href={`/manager/employees/${empId}`}>{body}</Link> : body}
                </StaggerItem>
              );
            })}
          </Stagger>
          <Pager page={att.data?.current_page ?? 1} totalPages={att.data?.total_pages ?? 1} onPage={setPage} />
        </>
      )}
    </div>
  );
}
