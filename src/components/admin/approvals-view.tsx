"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, FileText, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Stagger, StaggerItem } from "@/components/motion";
import { Pager, PersonLine, SearchBox, useDebounced } from "@/components/manager/shared";
import {
  ADMIN_KINDS, useAdminBranches, useAdminDecide, useAdminRequests, usePendingCounts, type AdminKind, type AdminRequest, type AdminStatus,
} from "@/lib/api/admin-hooks";
import { errorMessage, mediaUrl } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export const KIND_LABEL: Record<AdminKind, string> = {
  LEAVE: "Leave",
  PUNCH: "Attendance",
  DELETE_PUNCH: "Delete punch",
  REMOTE: "Remote",
  ADVANCE: "Advance salary",
};
const TAB_PARAM: Record<string, AdminKind> = { leave: "LEAVE", attendance: "PUNCH", delete_punch: "DELETE_PUNCH", remote: "REMOTE", advance: "ADVANCE" };
const PARAM_OF = Object.fromEntries(Object.entries(TAB_PARAM).map(([k, v]) => [v, k])) as Record<AdminKind, string>;

const STATUS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ALL", label: "All statuses" },
];

export function AdminApprovals() {
  const params = useSearchParams();
  const router = useRouter();
  const [kind, setKindState] = useState<AdminKind>(TAB_PARAM[params.get("tab") ?? ""] ?? "LEAVE");
  const [status, setStatus] = useState<AdminStatus>("PENDING");
  const [branch, setBranch] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { counts } = usePendingCounts();
  const branches = useAdminBranches();
  const list = useAdminRequests(kind, { status, branch, q, page });

  const setKind = (k: AdminKind) => {
    setKindState(k);
    setPage(1);
    router.replace(`/admin/approvals?tab=${PARAM_OF[k]}`, { scroll: false });
  };
  const branchOpts = [{ value: "", label: "All branches" }, ...(branches.data?.data ?? []).map((b) => ({ value: String(b.id), label: b.name }))];
  const items = list.data?.items ?? [];

  return (
    <div>
      <PageHeader title="Approvals" subtitle="Requests from every branch" />
      <Segmented className="mb-3" value={kind} onChange={setKind} options={ADMIN_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k], count: counts[k] }))} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_11rem]">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name or employee ID" />
        <ChoiceSelect className="bg-card" value={branch} onChange={(v) => { setBranch(v); setPage(1); }} options={branchOpts} placeholder="All branches" />
        <ChoiceSelect className="bg-card" value={status} onChange={(v) => { setStatus((v || "ALL") as AdminStatus); setPage(1); }} options={STATUS} />
      </div>

      {list.isLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : !items.length ? (
        <EmptyState title="Nothing here" description={status === "PENDING" ? `No pending ${KIND_LABEL[kind].toLowerCase()} requests.` : "No requests match these filters."} />
      ) : (
        <>
          <Stagger className="grid gap-3 lg:grid-cols-2">
            {items.map((r) => (
              <StaggerItem key={r.key}><AdminRequestCard item={r} /></StaggerItem>
            ))}
          </Stagger>
          <Pager page={list.data?.page ?? 1} totalPages={list.data?.totalPages ?? 1} onPage={setPage} />
        </>
      )}
    </div>
  );
}

export function AdminRequestCard({ item }: { item: AdminRequest }) {
  const pending = item.status === "PENDING";
  return (
    <Surface className="flex h-full flex-col gap-3 p-4">
      <PersonLine
        name={item.name}
        src={item.photo}
        sub={[item.code, item.branch].filter(Boolean).join(" · ")}
        right={<StatusPill status={item.statusLabel || item.status} />}
      />
      <div className="space-y-1.5 rounded-xl bg-background/50 p-3 text-xs">
        <p className="font-semibold">{item.title}</p>
        {item.lines.map((l, i) => <p key={i} className="text-muted-foreground">{l}</p>)}
        {item.reason && <p className="line-clamp-3 text-foreground/80">“{item.reason}”</p>}
        {item.created && <p className="pt-0.5 text-[11px] text-muted-foreground/80">Requested {item.created}</p>}
        {item.document && (
          <a href={mediaUrl(item.document)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 pt-0.5 font-medium text-violet-300 hover:text-white">
            <FileText className="size-3.5" /> View attachment
          </a>
        )}
      </div>
      {pending && <AdminDecision item={item} className="mt-auto" />}
    </Surface>
  );
}

function AdminDecision({ item, className }: { item: AdminRequest; className?: string }) {
  const m = useAdminDecide();
  const [note, setNote] = useState("");
  const what = item.kind === "LEAVE" ? (item.isCancel ? "leave cancellation" : "leave request") : `${KIND_LABEL[item.kind].toLowerCase()} request`;
  const run = (decision: "approve" | "reject") =>
    m.mutateAsync({ item, decision, note: note.trim() }).then(
      (r) => {
        toast.success(r.message || (decision === "approve" ? "Approved." : "Rejected."));
        setNote("");
      },
      (e) => {
        toast.error(errorMessage(e));
        throw e;
      },
    );
  const noteBox = (placeholder: string) => (
    <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={placeholder} className="min-h-20 rounded-xl border-white/10 bg-background/60 px-3 py-2.5 text-sm" />
  );

  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      <ConfirmDialog
        title="Reject this request?"
        description={<>{item.name}&apos;s {what} will be rejected.</>}
        confirmLabel="Reject"
        destructive
        icon={<X />}
        body={noteBox("Reason (optional, shown to the employee)")}
        onConfirm={() => run("reject")}
      >
        <span className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-destructive/30 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10">
          <X className="size-4" /> Reject
        </span>
      </ConfirmDialog>
      <ConfirmDialog
        title="Approve this request?"
        description={
          item.kind === "ADVANCE"
            ? <>Approving records the advance as <b className="text-foreground">paid today</b> for {item.name}. This can&apos;t be undone here.</>
            : <>{item.name}&apos;s {what} will be approved.</>
        }
        confirmLabel="Approve"
        icon={<Check />}
        body={item.kind === "ADVANCE" ? noteBox("Remarks (optional)") : undefined}
        onConfirm={() => run("approve")}
      >
        <span className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary text-xs font-semibold text-white shadow-md shadow-primary/25 transition-colors hover:bg-primary/90">
          <Check className="size-4" /> Approve
        </span>
      </ConfirmDialog>
    </div>
  );
}
