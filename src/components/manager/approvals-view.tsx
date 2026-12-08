"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Clock3, FileText, House, Trash2 } from "lucide-react";
import { PageHeader, EmptyState, ErrorState, StatusPill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { DecisionButtons, Pager, PersonLine, SearchBox, useDebounced } from "./shared";
import {
  useAttendanceRequests, useBranchLeaves, useManagerFeatures, type ApprovalKind, type LeaveFilter, type RequestFilter,
} from "@/lib/api/manager-hooks";
import type { AttendanceRequestItem, BranchLeaveRow } from "@/lib/api/manager-types";
import { errorMessage, mediaUrl } from "@/lib/api/client";

type Tab = "ATTENDANCE" | "DELETE_PUNCH" | "REMOTE" | "LEAVE" | "CANCEL";
type Status = "REQUESTED" | "APPROVED" | "REJECTED" | "ALL";

const TABS: { value: Tab; label: string }[] = [
  { value: "LEAVE", label: "Leave" },
  { value: "ATTENDANCE", label: "Attendance" },
  { value: "DELETE_PUNCH", label: "Delete punch" },
  { value: "REMOTE", label: "Remote" },
  { value: "CANCEL", label: "Leave cancel" },
];
const STATUS_OPTS = [
  { value: "REQUESTED", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ALL", label: "All statuses" },
];

const ICON = { ATTENDANCE: Clock3, DELETE_PUNCH: Trash2, REMOTE: House, LEAVE: CalendarDays, CANCEL: CalendarDays } as const;

export function ApprovalsView() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = (params.get("tab")?.toUpperCase() as Tab) || "LEAVE";
  const [tab, setTabState] = useState<Tab>(TABS.some((t) => t.value === initial) ? initial : "LEAVE");
  const [status, setStatus] = useState<Status>("REQUESTED");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const features = useManagerFeatures();

  const setTab = (t: Tab) => {
    setTabState(t);
    setPage(1);
    router.replace(`/manager/approvals?tab=${t.toLowerCase()}`, { scroll: false });
  };

  const isLeave = tab === "LEAVE" || tab === "CANCEL";
  const canDecide = tab === "REMOTE" ? features.remote_work_request : isLeave ? features.leave_approve : features.attendance_approve;

  return (
    <div>
      <PageHeader title="Approvals" subtitle="Review requests from your branch" />
      <Segmented className="mb-3" value={tab} onChange={setTab} options={TABS} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchBox className="flex-1" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name or employee ID" />
        <ChoiceSelect className="bg-card sm:w-44" value={status} onChange={(v) => { setStatus((v || "ALL") as Status); setPage(1); }} options={STATUS_OPTS} />
      </div>
      {isLeave ? (
        <LeaveList filter={{ type: tab === "CANCEL" ? "cancel" : "leave", status: status === "ALL" ? "" : (status.toLowerCase() as LeaveFilter["status"]), q, page }} canDecide={canDecide} onPage={setPage} />
      ) : (
        <RequestList filter={{ type: tab as RequestFilter["type"], status, q, page }} canDecide={canDecide} onPage={setPage} />
      )}
    </div>
  );
}

function ListSkeleton() {
  return <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>;
}

function RequestList({ filter, canDecide, onPage }: { filter: RequestFilter; canDecide: boolean; onPage: (p: number) => void }) {
  const q = useAttendanceRequests(filter);
  if (q.isLoading) return <ListSkeleton />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  const items = q.data?.data ?? [];
  if (!items.length) return <EmptyState title="Nothing here" description={filter.status === "REQUESTED" ? "No pending requests. You're all caught up." : "No requests match these filters."} />;
  return (
    <>
      <Stagger className="grid gap-3 lg:grid-cols-2">
        {items.map((r) => (
          <StaggerItem key={`${r.request_type}-${r.id}`}>
            <RequestCard item={r} canDecide={canDecide} />
          </StaggerItem>
        ))}
      </Stagger>
      <Pager page={q.data?.current_page ?? 1} totalPages={q.data?.total_pages ?? 1} onPage={onPage} />
    </>
  );
}

const KIND_LABEL: Record<AttendanceRequestItem["request_type"], string> = { ATTENDANCE: "attendance request", DELETE_PUNCH: "delete punch request", REMOTE: "remote work request" };

export function RequestCard({ item, canDecide }: { item: AttendanceRequestItem; canDecide: boolean }) {
  const r = item.request;
  const Icon = ICON[item.request_type];
  const pending = r.status === "REQUESTED";
  return (
    <Surface className="flex h-full flex-col gap-3 p-4">
      <PersonLine
        name={item.employee.name}
        src={item.employee.profile_picture}
        sub={[item.employee.employee_code, item.employee.designation].filter(Boolean).join(" · ")}
        right={<StatusPill status={pending ? "Pending" : r.status} />}
      />
      <div className="space-y-1.5 rounded-xl bg-background/50 p-3 text-xs">
        <p className="flex items-center gap-2 font-semibold text-foreground">
          <Icon className="size-3.5 text-violet-300" /> {r.category_display}
          {item.request_type === "REMOTE" && <span className="font-normal text-muted-foreground">· {item.request.total_days} day(s)</span>}
        </p>
        {r.date_text && <p className="whitespace-pre-line text-muted-foreground">{r.date_text}</p>}
        {r.time_text && <p className="text-muted-foreground">{r.time_text}</p>}
        {r.reason && <p className="line-clamp-3 text-foreground/80">“{r.reason}”</p>}
        {r.requested_at && <p className="pt-0.5 text-[11px] text-muted-foreground/80">Requested {r.requested_at}</p>}
      </div>
      {pending && canDecide && (
        <DecisionButtons className="mt-auto" kind={item.request_type as ApprovalKind} id={item.id} who={item.employee.name} what={KIND_LABEL[item.request_type]} />
      )}
    </Surface>
  );
}

function LeaveList({ filter, canDecide, onPage }: { filter: LeaveFilter; canDecide: boolean; onPage: (p: number) => void }) {
  const q = useBranchLeaves(filter);
  if (q.isLoading) return <ListSkeleton />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  const items = q.data?.data ?? [];
  if (!items.length) return <EmptyState title="Nothing here" description={filter.status === "requested" ? "No pending leave requests." : "No leave requests match these filters."} />;
  return (
    <>
      <Stagger className="grid gap-3 lg:grid-cols-2">
        {items.map((r) => (
          <StaggerItem key={`${r.row_type}-${r.row_type === "CANCEL_REQUEST" ? r.cancel_request_id : r.id}`}>
            <LeaveCard row={r} canDecide={canDecide} />
          </StaggerItem>
        ))}
      </Stagger>
      <Pager page={q.data?.page ?? 1} totalPages={q.data?.total_pages ?? 1} onPage={onPage} />
    </>
  );
}

export function LeaveCard({ row, canDecide }: { row: BranchLeaveRow; canDecide: boolean }) {
  const isCancel = row.row_type === "CANCEL_REQUEST";
  const pending = isCancel ? row.cancel_request_status === "PENDING" : row.status === "REQUESTED";
  const statusText = isCancel ? row.status_display : pending ? "Pending" : row.status;
  return (
    <Surface className="flex h-full flex-col gap-3 p-4">
      <PersonLine
        name={row.employee_name}
        src={row.profile_picture}
        sub={[row.employee_code, row.job_role_name].filter(Boolean).join(" · ")}
        right={<StatusPill status={statusText} />}
      />
      <div className="space-y-1.5 rounded-xl bg-background/50 p-3 text-xs">
        <p className="flex items-center gap-2 font-semibold">
          <CalendarDays className="size-3.5 text-violet-300" />
          {isCancel ? `Cancel ${row.leave_type}` : row.leave_type}
          <span className="font-normal text-muted-foreground">· {row.duration_text}</span>
        </p>
        <p className="text-muted-foreground">{row.date_text}</p>
        {row.request_dates && row.request_dates.includes("\n") && <p className="whitespace-pre-line text-muted-foreground/90">{row.request_dates}</p>}
        {(isCancel ? row.cancel_reason || row.reason : row.reason) && (
          <p className="line-clamp-3 text-foreground/80">“{isCancel ? row.cancel_reason || row.reason : row.reason}”</p>
        )}
        {row.rejection_reason && !pending && <p className="text-[11px] text-muted-foreground">Note: {row.rejection_reason}</p>}
        {row.document && (
          <a href={mediaUrl(row.document)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 pt-0.5 font-medium text-violet-300 hover:text-white">
            <FileText className="size-3.5" /> View attachment
          </a>
        )}
      </div>
      {pending && canDecide && (
        <DecisionButtons
          className="mt-auto"
          kind={isCancel ? "CANCEL_LEAVE" : "LEAVE"}
          id={isCancel ? row.cancel_request_id : row.id}
          who={row.employee_name}
          what={isCancel ? "leave cancellation" : "leave request"}
        />
      )}
    </Surface>
  );
}
