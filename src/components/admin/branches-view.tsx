"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, ChevronRight, Fingerprint } from "lucide-react";
import { EmptyState, ErrorState, PageHeader, Pill, SectionTitle, StatusPill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { StatTile } from "@/components/shared/stat";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Stagger, StaggerItem } from "@/components/motion";
import { Pager, PersonLine, SearchBox, useDebounced } from "@/components/manager/shared";
import { useAdminBranchEmployees, useAdminBranches, useBranchDetail } from "@/lib/api/admin-hooks";
import { errorMessage } from "@/lib/api/client";

export function AdminBranches() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const list = useAdminBranches(q, page, 20);
  const d = list.data;

  return (
    <div>
      <PageHeader title="Branches" subtitle={d ? `${d.total_items} branch${d.total_items === 1 ? "" : "es"} · today's attendance` : "Your branches"} />
      <SearchBox className="mb-4" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search branches" />
      {list.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : !d?.data.length ? (
        <EmptyState title="No branches found" />
      ) : (
        <>
          <Stagger className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {d.data.map((b) => (
              <StaggerItem key={b.id}>
                <Link href={`/admin/branches/${b.id}`}>
                  <Surface className="p-4 transition-colors hover:border-white/15">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-violet-300"><Building2 className="size-4.5" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{b.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">Manager: {b.manager_name}</p>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </div>
                    <Progress value={b.total_employees ? (b.present / b.total_employees) * 100 : 0} className="mt-4 h-1.5" />
                    <div className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                      <span>{b.total_employees} staff</span>
                      <span className="text-success">{b.present} present</span>
                      <span className="text-destructive">{b.absent} absent</span>
                      <span className="text-info">{b.on_leave} on leave</span>
                    </div>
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

export function AdminBranchDetail({ id }: { id: number }) {
  const detail = useBranchDetail(id);
  const [status, setStatus] = useState<"all" | "active" | "inactive">("active");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const emps = useAdminBranchEmployees(id, status, q, page);
  const b = detail.data?.branch;

  return (
    <div>
      <PageHeader title={b?.name ?? "Branch"} subtitle={b ? [b.code, b.date].filter(Boolean).join(" · ") : undefined} back="/admin/branches" />
      {detail.isError && <ErrorState message={errorMessage(detail.error)} onRetry={() => detail.refetch()} />}

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {!b
          ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[74px] rounded-2xl" />)
          : [
              { label: "Staff", value: b.total_employees, tone: "text-foreground" },
              { label: "Present", value: b.present, tone: "text-success" },
              { label: "Absent", value: b.absent, tone: "text-destructive" },
              { label: "On leave", value: b.on_leave, tone: "text-info" },
              { label: "Not marked", value: b.pending, tone: "text-warning" },
            ].map((s, i) => <StatTile key={s.label} index={i} {...s} className={i === 4 ? "col-span-2 sm:col-span-1" : undefined} />)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section className="space-y-5">
          <div>
            <SectionTitle title="Branch managers" />
            <Surface className="p-2">
              {!b ? (
                <Skeleton className="m-2 h-12 rounded-xl" />
              ) : !b.managers?.length ? (
                <p className="px-3 py-5 text-center text-xs text-muted-foreground">No manager assigned.</p>
              ) : (
                b.managers.map((m) => (
                  <Link key={m.id} href={`/admin/employees/${m.id}`} className="block rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.03]">
                    <PersonLine name={m.name} src={m.profile_picture} sub={m.employee_id} right={m.attendance_status ? <StatusPill status={m.attendance_status} /> : undefined} />
                  </Link>
                ))
              )}
            </Surface>
          </div>
          {b?.device_summary && (
            <Surface className="flex items-center gap-3 p-4 text-xs text-muted-foreground">
              <Fingerprint className="size-4 text-violet-300" /> {b.device_summary}
            </Surface>
          )}
        </section>

        <section>
          <SectionTitle title="Employees" />
          <Segmented
            className="mb-3"
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={[
              { value: "active", label: "Active", count: emps.data?.tabs.active },
              { value: "inactive", label: "Inactive", count: emps.data?.tabs.inactive },
              { value: "all", label: "All", count: emps.data?.tabs.all },
            ]}
          />
          <SearchBox className="mb-3" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search employees" />
          {emps.isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
          ) : emps.isError ? (
            <ErrorState message={errorMessage(emps.error)} onRetry={() => emps.refetch()} />
          ) : !emps.data?.data.length ? (
            <EmptyState title="No employees" />
          ) : (
            <>
              <div className="grid gap-2 md:grid-cols-2">
                {emps.data.data.map((e) => (
                  <Link key={e.id} href={`/admin/employees/${e.id}`}>
                    <Surface className="p-3 transition-colors hover:border-white/15">
                      <PersonLine
                        name={e.name}
                        src={e.profile_picture}
                        sub={[e.employee_id, e.job_role].filter(Boolean).join(" · ")}
                        right={e.status !== "Active" ? <Pill tone="muted">Inactive</Pill> : undefined}
                      />
                    </Surface>
                  </Link>
                ))}
              </div>
              <Pager page={emps.data.current_page} totalPages={emps.data.total_pages} onPage={setPage} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
