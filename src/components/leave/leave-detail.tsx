"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, ExternalLink, FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { LeaveListItem } from "@/lib/api/types";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusPill } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useCancelLeave, useFeatures, useLeaveCancelDetail, useUploadCertificate } from "@/lib/api/hooks";
import { errorMessage, mediaUrl } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function durationLines(html?: string | null) {
  return (html ?? "").split(/<br\s*\/?>/i).map((l) => l.replace(/<[^>]+>/g, "").trim()).filter(Boolean);
}

const BLOCKED: Record<string, string> = { already_passed: "Passed", attendance_finalized: "Finalised" };

export function LeaveDetail({ item, onClose }: { item: LeaveListItem | null; onClose: () => void }) {
  const features = useFeatures();
  const [cancelMode, setCancelMode] = useState(false);
  const cancellable = !!item && features.leave_cancel && (item.status === "PENDING" || item.status === "APPROVED");
  const detail = useLeaveCancelDetail(cancelMode && item ? item.id : null);
  const cancel = useCancelLeave();
  const upload = useUploadCertificate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);

  function close() {
    setConfirming(false);
    setCancelMode(false);
    setPicked([]);
    setReason("");
    onClose();
  }

  const rows = detail.data?.dates.filter((d) => d.status === "ACTIVE") ?? [];

  return (
    <Modal open={!!item} onOpenChange={(o) => !o && close()} title={item?.leave_type ?? "Leave"}>
      {item && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
            <StatusPill status={item.status_display} />
            <span>Applied {fmtDate(item.applied_date)}</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <Info label="From" value={fmtDate(item.from_date, "dd MMM")} />
            <Info label="To" value={fmtDate(item.to_date, "dd MMM")} />
            <Info label="Days" value={String(Number(item.total_leave_days))} />
          </div>

          {durationLines(item.duration_details).length > 0 && (
            <Block title="Dates">
              <ul className="space-y-1">
                {durationLines(item.duration_details).map((l) => <li key={l} className="text-[13px]">{l}</li>)}
              </ul>
            </Block>
          )}
          {item.reason && <Block title="Reason"><p className="text-[13px]">{item.reason}</p></Block>}
          {item.cancel_reason && <Block title="Cancel reason"><p className="text-[13px]">{item.cancel_reason}</p></Block>}
          {item.rejection_reason && (
            <Block title="Admin remarks" className="border-destructive/20 bg-destructive/5"><p className="text-[13px]">{item.rejection_reason}</p></Block>
          )}

          <div className="flex flex-wrap gap-2">
            {item.medical_certificate && (
              <a href={mediaUrl(item.medical_certificate)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg bg-secondary px-3 text-xs font-medium hover:bg-accent">
                <ExternalLink className="size-4" /> View certificate
              </a>
            )}
            {(item.status === "PENDING" || item.status === "APPROVED") && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    upload.mutate({ id: item.id, file: f }, {
                      onSuccess: (r) => toast.success(r.message ?? "Uploaded."),
                      onError: (err) => toast.error(errorMessage(err)),
                    });
                    e.target.value = "";
                  }}
                />
                <Button variant="secondary" className="h-9 rounded-lg px-3 text-xs" disabled={upload.isPending} onClick={() => fileRef.current?.click()}>
                  {upload.isPending ? <Loader2 className="animate-spin" /> : <FileUp />}
                  {item.medical_certificate ? "Replace certificate" : "Upload certificate"}
                </Button>
              </>
            )}
          </div>

          {cancellable && !cancelMode && (
            <Button variant="destructive" className="h-10 w-full rounded-xl text-sm" onClick={() => setCancelMode(true)}>
              <Ban /> Cancel Leave
            </Button>
          )}

          <AnimatePresence>
            {cancelMode && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden">
                <p className="text-[13px] font-semibold">Choose the dates to cancel</p>
                {detail.isLoading && <Skeleton className="h-24 rounded-2xl" />}
                {detail.isError && <p className="text-sm text-destructive">{errorMessage(detail.error)}</p>}
                {detail.data?.pending_cancel_request && (
                  <p className="rounded-xl bg-warning/10 p-3 text-xs text-warning">A cancellation request is already pending for this leave.</p>
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  {rows.map((r) => {
                    const on = picked.includes(r.date);
                    return (
                      <button
                        key={r.date}
                        type="button"
                        disabled={!r.cancellable}
                        onClick={() => setPicked((p) => (on ? p.filter((x) => x !== r.date) : [...p, r.date]))}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-all disabled:cursor-not-allowed disabled:opacity-45",
                          on ? "border-primary bg-primary/15" : "border-white/10 hover:border-white/20",
                        )}
                      >
                        <span className={cn("grid size-5 place-items-center rounded-md border", on ? "border-primary bg-primary text-white" : "border-white/20")}>
                          {on && <Check className="size-3.5" />}
                        </span>
                        <span className="flex-1">
                          <span className="block font-medium">{fmtDate(r.date, "dd MMM")} · {r.day.slice(0, 3)}</span>
                          <span className="block text-xs text-muted-foreground">{r.day_type}{r.blocked_reason && ` · ${BLOCKED[r.blocked_reason]}`}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {item.status === "APPROVED" && (
                  <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for cancelling (optional)" className="min-h-20 rounded-xl border-white/10 bg-background/60 px-3 py-2.5 text-sm" />
                )}
                <p className="text-xs text-muted-foreground">
                  {item.status === "APPROVED" ? "Approved leave needs admin approval to cancel." : "Pending leave is cancelled immediately."}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" className="h-10 rounded-xl" onClick={() => setCancelMode(false)}>Back</Button>
                  <Button
                    className="h-10 rounded-xl bg-destructive text-white hover:bg-destructive/85"
                    disabled={!picked.length || cancel.isPending || !!detail.data?.pending_cancel_request}
                    onClick={() => setConfirming(true)}
                  >
                    {cancel.isPending && <Loader2 className="animate-spin" />} Cancel {picked.length || ""} day{picked.length === 1 ? "" : "s"}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={`Cancel ${picked.length} day${picked.length === 1 ? "" : "s"} of leave?`}
            description={
              <>
                {[...picked].sort().map((d) => fmtDate(d, "dd MMM")).join(", ")}
                <br />
                {item.status === "APPROVED" ? "This sends a cancellation request to your admin." : "These days will be cancelled right away."}
              </>
            }
            confirmLabel="Yes, cancel"
            cancelLabel="Keep leave"
            destructive
            icon={<Ban />}
            onConfirm={async () => {
              try {
                const r = await cancel.mutateAsync({ leave_application_id: item.id, cancel_dates: picked, reason: reason.trim() });
                toast.success(r.message ?? "Done.");
                close();
              } catch (err) {
                toast.error(errorMessage(err));
                throw err;
              }
            }}
          />
        </div>
      )}
    </Modal>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/[0.04] py-2">
      <p className="text-[10px] text-muted-foreground uppercase">{label}</p>
      <p className="mt-0.5 text-[13px] font-semibold">{value}</p>
    </div>
  );
}
function Block({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-white/[0.06] bg-white/[0.02] p-3", className)}>
      <p className="mb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</p>
      {children}
    </div>
  );
}
