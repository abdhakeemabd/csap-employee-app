"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { DateField } from "@/components/shared/pickers";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { Pager, PersonLine, SearchBox, useDebounced } from "@/components/manager/shared";
import { useAdminBranches, useCompanyAttendance, type AttTab } from "@/lib/api/admin-hooks";
import { errorMessage } from "@/lib/api/client";

const TABS: AttTab[] = ["all", "present", "absent", "on_leave", "pending", "week_off", "holiday"];
const LABEL: Record<AttTab, string> = { all: "All", present: "Present", absent: "Absent", on_leave: "On leave", pending: "Not marked", week_off: "Week off", holiday: "Holiday" };

export function AdminAttendance() {
  const params = useSearchParams();
  const today = format(new Date(), "yyyy-MM-dd");
  const initial = params.get("tab") as AttTab | null;
  const [tab, setTab] = useState<AttTab>(initial && TABS.includes(initial) ? initial : "all");
  const [date, setDate] = useState(today);
  const [branch, setBranch] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const branches = useAdminBranches();
  const att = useCompanyAttendance({ date, branch, tab, q, page });
  const d = att.data;
  const s = d?.summary;
  // summary.on_leave also counts week-offs and holidays in the ERP; show leave on its own.
  const count: Partial<Record<AttTab, number>> = s
    ? { all: s.employees, present: s.present, absent: s.absent, pending: s.pending, week_off: s.week_off, holiday: s.holiday, on_leave: Math.max(0, s.on_leave - s.week_off - s.holiday) }
    : {};

  return (
    <div>
      <PageHeader
        title="Attendance"
        subtitle={d?.date_display ?? "Company-wide attendance"}
        actions={<div className="w-40"><DateField max={today} value={date} onChange={(v) => { setDate(v || today); setPage(1); }} /></div>}
      />
      <Segmented className="mb-3" value={tab} onChange={(v) => { setTab(v); setPage(1); }} options={TABS.map((t) => ({ value: t, label: LABEL[t], count: count[t] }))} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, ID or role" />
        <ChoiceSelect
          className="bg-card"
          value={branch}
          onChange={(v) => { setBranch(v); setPage(1); }}
          options={[{ value: "", label: "All branches" }, ...(branches.data?.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))]}
          placeholder="All branches"
        />
      </div>

      {att.isLoading ? (
        <div className="grid gap-2 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : att.isError ? (
        <ErrorState message={errorMessage(att.error)} onRetry={() => att.refetch()} />
      ) : !d?.employees.length ? (
        <EmptyState title="No one here" description="No employees match this filter for the selected day." />
      ) : (
        <>
          <Stagger className="grid gap-2 md:grid-cols-2">
            {d.employees.map((e) => (
              <StaggerItem key={e.id}>
                <Link href={`/admin/employees/${e.id}`}>
                  <Surface className="p-3 transition-colors hover:border-white/15">
                    <PersonLine
                      name={e.name}
                      src={e.profile_picture}
                      sub={[e.employee_id, e.branch_name, e.work_mode].filter(Boolean).join(" · ")}
                      right={<StatusPill status={e.attendance_status} />}
                    />
                  </Surface>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
          <Pager page={d.current_page} totalPages={d.total_pages} onPage={setPage} />
        </>
      )}
    </div>
  );
}
