"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarClock, ClipboardCheck } from "lucide-react";
import { EmptyState, ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/motion";
import { Pager, PersonLine, SearchBox, useDebounced } from "./shared";
import { useUpcomingLeaves } from "@/lib/api/manager-hooks";
import { errorMessage } from "@/lib/api/client";

/** Approved leave from today on; pending leave lives under Approvals. */
export function ManagerLeaves() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const list = useUpcomingLeaves(q, page);
  const d = list.data;

  return (
    <div>
      <PageHeader
        title="Leaves"
        subtitle="Approved leave in your branch, from today on"
        actions={
          <Button nativeButton={false} render={<Link href="/manager/approvals?tab=leave" />} variant="secondary" className="h-9 rounded-xl text-xs">
            <ClipboardCheck /> Pending requests
          </Button>
        }
      />
      <SearchBox className="mb-4" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, ID or leave type" />

      {list.isLoading ? (
        <div className="grid gap-2 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[72px] rounded-2xl" />)}</div>
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : !d?.data.length ? (
        <EmptyState title="No upcoming leave" description="Nobody in your branch has approved leave coming up." />
      ) : (
        <>
          <Stagger className="grid gap-2 md:grid-cols-2">
            {d.data.map((l) => (
              <StaggerItem key={l.id}>
                <Link href={`/manager/employees/${l.employee_id}`}>
                  <Surface className="p-3 transition-colors hover:border-white/15">
                    <PersonLine name={l.employee_name} src={l.profile_picture} sub={[l.employee_code, l.job_role_name].filter(Boolean).join(" · ")} />
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[52px] text-[11px]">
                      <span className="font-semibold text-violet-300">{l.leave_type}</span>
                      <span className="flex items-center gap-1 text-muted-foreground"><CalendarClock className="size-3.5" />{l.date_text}</span>
                      <span className="text-muted-foreground">{l.duration_text}</span>
                    </div>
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
