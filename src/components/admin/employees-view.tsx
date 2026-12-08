"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { EmptyState, ErrorState, PageHeader, Pill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { Pager, PersonLine, SearchBox, useDebounced } from "@/components/manager/shared";
import { useAdminBranches, useAdminEmployees } from "@/lib/api/admin-hooks";
import { errorMessage } from "@/lib/api/client";

export function AdminEmployees() {
  const [status, setStatus] = useState<"ACTIVE" | "DEACTIVATE" | "ALL">("ACTIVE");
  const [branch, setBranch] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const branches = useAdminBranches();
  const list = useAdminEmployees({ status, branch, q, page });
  const d = list.data;

  return (
    <div>
      <PageHeader title="Employees" subtitle={d ? `${d.total_items} employee${d.total_items === 1 ? "" : "s"}` : "Everyone in your company"} />
      <Segmented
        className="mb-3"
        value={status}
        onChange={(v) => { setStatus(v); setPage(1); }}
        options={[{ value: "ACTIVE", label: "Active" }, { value: "DEACTIVATE", label: "Inactive" }, { value: "ALL", label: "All" }]}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, ID, phone or email" />
        <ChoiceSelect
          className="bg-card"
          value={branch}
          onChange={(v) => { setBranch(v); setPage(1); }}
          options={[{ value: "", label: "All branches" }, ...(branches.data?.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))]}
          placeholder="All branches"
        />
      </div>

      {list.isLoading ? (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : !d?.items.length ? (
        <EmptyState title="No employees found" description={q ? "Try a different search." : "No employees in this list."} />
      ) : (
        <>
          <Stagger className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {d.items.map((e) => (
              <StaggerItem key={e.id}>
                <Link href={`/admin/employees/${e.id}`}>
                  <Surface className="p-3 transition-colors hover:border-white/15">
                    <PersonLine
                      name={e.employee_name}
                      src={e.profile_picture}
                      sub={[e.employee_id, e.job_role_name, e.branch_name].filter(Boolean).join(" · ")}
                      right={
                        <span className="flex shrink-0 items-center gap-1.5">
                          {e.is_branch_admin && <Pill tone="primary">Manager</Pill>}
                          {e.status !== "ACTIVE" && <Pill tone="muted">Inactive</Pill>}
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </span>
                      }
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
