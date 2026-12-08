"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDecide, type ApprovalKind } from "@/lib/api/manager-hooks";
import { errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** Avatar + name + secondary line, used in every manager list. */
export function PersonLine({
  name, sub, src, className, right,
}: { name: string; sub?: React.ReactNode; src?: string | null; className?: string; right?: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <UserAvatar name={name} src={src} className="size-10 ring-1 ring-offset-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold capitalize">{name.toLowerCase()}</p>
        {sub && <p className="truncate text-[11px] text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** Approve / Reject with a confirmation step; reject takes an optional note for the employee. */
export function DecisionButtons({
  kind, id, who, what, disabled, className, onDone,
}: { kind: ApprovalKind; id: number; who: string; what: string; disabled?: boolean; className?: string; onDone?: () => void }) {
  const m = useDecide();
  const [note, setNote] = useState("");
  const run = (decision: "approve" | "reject") =>
    m.mutateAsync({ kind, id, decision, reason: note }).then(
      (r) => {
        toast.success(r.message && r.message !== "Success" ? r.message : decision === "approve" ? "Request approved." : "Request rejected.");
        setNote("");
        onDone?.();
      },
      (e) => {
        toast.error(errorMessage(e));
        throw e;
      },
    );

  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      <ConfirmDialog
        title="Reject this request?"
        description={<>{who}&apos;s {what} will be rejected and they will be notified.</>}
        confirmLabel="Reject"
        destructive
        icon={<X />}
        onConfirm={() => run("reject")}
        triggerClassName={cn(disabled && "pointer-events-none opacity-50")}
        body={
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason (optional, shown to the employee)"
            className="min-h-20 rounded-xl border-white/10 bg-background/60 px-3 py-2.5 text-sm"
          />
        }
      >
        <span className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-destructive/30 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10">
          <X className="size-4" /> Reject
        </span>
      </ConfirmDialog>
      <ConfirmDialog
        title="Approve this request?"
        description={<>{who}&apos;s {what} will be approved.</>}
        confirmLabel="Approve"
        icon={<Check />}
        onConfirm={() => run("approve")}
        triggerClassName={cn(disabled && "pointer-events-none opacity-50")}
      >
        <span className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary text-xs font-semibold text-white shadow-md shadow-primary/25 transition-colors hover:bg-primary/90">
          <Check className="size-4" /> Approve
        </span>
      </ConfirmDialog>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 rounded-xl border-white/10 bg-card pl-9 text-sm" />
    </div>
  );
}

export function Pager({ page, totalPages, onPage, className }: { page: number; totalPages: number; onPage: (p: number) => void; className?: string }) {
  if (totalPages <= 1) return null;
  return (
    <div className={cn("mt-4 flex items-center justify-center gap-3", className)}>
      <Button variant="secondary" size="icon" className="size-9 rounded-xl" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        <ChevronLeft />
      </Button>
      <span className="text-xs text-muted-foreground tabular">Page {page} of {totalPages}</span>
      <Button variant="secondary" size="icon" className="size-9 rounded-xl" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
        <ChevronRight />
      </Button>
    </div>
  );
}

/** Debounce a search box value before it hits the API. */
export function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const ATT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending", PRESENT: "Present", ABSENT: "Absent", LATE: "Late", HALF_DAY: "Half Day", UNDER_TIME: "Under Time",
  ON_LEAVE: "On Leave", WEEK_OFF: "Week Off", WEEK_OFF_WORK: "Week-Off Work", HOLIDAY: "Holiday", HOLIDAY_WORK: "Holiday Work",
};
