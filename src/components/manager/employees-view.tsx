"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { EmptyState, ErrorState, PageHeader, Pill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { Pager, PersonLine, SearchBox, useDebounced } from "./shared";
import { useBranchEmployees, type EmployeeFilter } from "@/lib/api/manager-hooks";
import { errorMessage } from "@/lib/api/client";

export function ManagerEmployees() {
  const [status, setStatus] = useState<EmployeeFilter["status"]>("ACTIVE");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const list = useBranchEmployees({ status, q, page });
  const d = list.data;

  return (
    <div>
      <PageHeader title="Team" subtitle="Employees in your branch" />
      <Segmented
        className="mb-3"
        value={status}
        onChange={(v) => { setStatus(v); setPage(1); }}
        options={[
          { value: "ACTIVE", label: "Active", count: d?.active_count },
          { value: "DEACTIVATE", label: "Inactive", count: d?.inactive_count },
          { value: "ALL", label: "All", count: d?.all_count },
        ]}
      />
      <SearchBox className="mb-4" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, ID, role, phone or email" />

      {list.isLoading ? (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : !d?.employees.length ? (
        <EmptyState title="No employees found" description={q ? "Try a different search." : "No employees in this list."} />
      ) : (
        <>
          <Stagger className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {d.employees.map((e) => (
              <StaggerItem key={e.id}>
                <Link href={`/manager/employees/${e.id}`}>
                  <Surface className="p-3 transition-colors hover:border-white/15">
                    <PersonLine
                      name={e.employee_name}
                      src={e.profile_picture}
                      sub={[e.employee_id, e.job_role_name].filter(Boolean).join(" · ")}
                      right={
                        <span className="flex shrink-0 items-center gap-1.5">
                          {e.status !== "ACTIVE" && <Pill tone="muted">Inactive</Pill>}
                          {e.wage_type && <Pill tone="primary">{e.wage_type}</Pill>}
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </span>
                      }
                    />
                  </Surface>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
          <Pager page={d.page} totalPages={d.total_pages} onPage={setPage} />
        </>
      )}
    </div>
  );
}
