"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Check, Info, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Modal, FormField } from "@/components/shared/modal";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { DateField, FileDrop } from "@/components/shared/pickers";
import { SessionSwitch } from "@/components/requests/dialogs";
import { useApplyLeave, useLeaveData, useLeavePreview } from "@/lib/api/hooks";
import { ApiError, errorMessage } from "@/lib/api/client";
import { toNumber } from "@/lib/format";
import { onlyCasualSick } from "@/lib/leave";
import { cn } from "@/lib/utils";

const TYPE_TONES = [
  "data-[on=true]:border-primary data-[on=true]:bg-primary/15 [&_.dot]:bg-primary",
  "data-[on=true]:border-info data-[on=true]:bg-info/12 [&_.dot]:bg-info",
  "data-[on=true]:border-success data-[on=true]:bg-success/12 [&_.dot]:bg-success",
  "data-[on=true]:border-warning data-[on=true]:bg-warning/12 [&_.dot]:bg-warning",
];

function useDebounced<T>(value: T, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Self-contained: loads leave types and balances itself, so it can be opened from any page. */
export function ApplyLeaveDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Request New Leave" description="Your request goes to your branch admin for approval.">
      <ApplyLeaveForm open={open} onOpenChange={onOpenChange} />
    </Modal>
  );
}

function ApplyLeaveForm({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const now = new Date();
  const data = useLeaveData(now.getMonth() + 1, now.getFullYear());
  const m = useApplyLeave();
  const today = format(now, "yyyy-MM-dd");
  const [type, setType] = useState("");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [startType, setStartType] = useState("FULL");
  const [endType, setEndType] = useState("FULL");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const single = from === to;

  const leaveTypes = onlyCasualSick(data.data?.leave_types ?? [], (t) => t.leave_name);
  const cards = onlyCasualSick((data.data?.cards ?? []).filter((c) => c.leave_type_id !== null), (c) => c.leave_type);
  const lopOnly = cards.length > 0 && cards.every((c) => toNumber(c.left) <= 0);
  const leftFor = (id: number) => cards.find((c) => c.leave_type_id === id);
  // Default to the first type so the user never has to open a dropdown for the common case.
  const typeValue = type || (leaveTypes[0] ? String(leaveTypes[0].id) : "");

  const previewParams = useDebounced({ from_date: from, to_date: to, start_day_type: startType, end_day_type: single ? "FULL" : endType });
  const preview = useLeavePreview(open ? previewParams : { start_day_type: "FULL", end_day_type: "FULL" });
  const previewWarning = preview.error instanceof ApiError && preview.error.httpStatus === 200 ? preview.error.message : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!typeValue) return toast.error("Choose a leave type.");
        if (!reason.trim()) return toast.error("Add a reason.");
        if (to < from) return toast.error("End date can't be before the start date.");
        const fd = new FormData();
        fd.append("leave_type", typeValue);
        fd.append("from_date", from);
        fd.append("to_date", to);
        fd.append("start_day_type", startType);
        fd.append("end_day_type", single ? "FULL" : endType);
        fd.append("reason", reason.trim());
        if (file) fd.append("medical_certificate", file);
        m.mutate(fd, {
          onSuccess: (r) => {
            toast.success(r.message ?? "Leave requested.");
            onOpenChange(false);
          },
          onError: (err) => toast.error(errorMessage(err)),
        });
      }}
    >
      {lopOnly && (
        <p className="flex gap-2 rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs text-warning">
          <Info className="mt-px size-3.5 shrink-0" />
          You have used all your available leave days. Extra days are recorded as Loss of Pay (LOP).
        </p>
      )}

      <FormField label="Leave type" required>
        {data.isLoading ? (
          <div className="grid grid-cols-2 gap-2"><Skeleton className="h-14 rounded-xl" /><Skeleton className="h-14 rounded-xl" /></div>
        ) : leaveTypes.length === 0 ? (
          <p className="rounded-xl border border-white/10 px-3 py-2.5 text-xs text-muted-foreground">No leave types are allocated to you yet.</p>
        ) : leaveTypes.length <= 4 ? (
          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {leaveTypes.map((t, i) => {
              const on = typeValue === String(t.id);
              const c = leftFor(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-on={on}
                  onClick={() => setType(String(t.id))}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-xl border border-white/10 bg-background/50 px-3 py-2.5 text-left transition-all hover:border-white/20 active:scale-[0.98]",
                    TYPE_TONES[i % TYPE_TONES.length],
                  )}
                >
                  <span className="dot size-2 shrink-0 rounded-full" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{t.leave_name}</span>
                    <span className="block text-[11px] text-muted-foreground">{c ? `${Number(c.left)} of ${Number(c.allocated)} left` : "Available"}</span>
                  </span>
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border transition-colors", on ? "border-transparent bg-white text-background" : "border-white/25")}>
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <ChoiceSelect value={typeValue} onChange={setType} options={leaveTypes.map((t) => ({ value: String(t.id), label: t.leave_name }))} placeholder="Select leave type" />
        )}
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="From" required>
          <DateField value={from} onChange={(v) => { setFrom(v); if (v > to) setTo(v); }} />
        </FormField>
        <FormField label="To" required>
          <DateField min={from} value={to} onChange={setTo} />
        </FormField>
      </div>

      <SessionSwitch single={single} startType={startType} endType={endType} onStart={setStartType} onEnd={setEndType} />

      <AnimatePresence mode="wait">
        {preview.data && (
          <motion.div key="ok" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-xs">
            <p className="flex items-center gap-2 font-semibold text-violet-200">
              <CalendarClock className="size-3.5" /> {preview.data.actual_leave_days} leave day(s)
              <span className="font-normal text-muted-foreground">of {preview.data.calendar_days} calendar day(s)</span>
            </p>
            {(preview.data.excluded_dates?.length ?? 0) > 0 && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                Excluded: {preview.data.excluded_dates.map((x) => `${x.date_display} (${x.reason})`).join(", ")}
              </p>
            )}
          </motion.div>
        )}
        {previewWarning && (
          <motion.p key="warn" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
            <TriangleAlert className="mt-px size-3.5 shrink-0" /> {previewWarning}
          </motion.p>
        )}
      </AnimatePresence>

      <FormField label="Reason" required>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Write the reason for your leave…" className="min-h-20 rounded-xl border-white/10 bg-background/60 px-3 py-2.5 text-sm" />
      </FormField>

      <FormField label="Attachment" hint="Optional — e.g. a medical certificate for sick leave.">
        <FileDrop file={file} onChange={setFile} onError={(msg) => toast.error(msg)} />
      </FormField>

      <Button type="submit" disabled={m.isPending || !leaveTypes.length} className="h-10 w-full rounded-xl bg-primary text-sm font-semibold shadow-md shadow-primary/25 hover:bg-primary/90">
        {m.isPending && <Loader2 className="animate-spin" />} Send Request
      </Button>
    </form>
  );
}
