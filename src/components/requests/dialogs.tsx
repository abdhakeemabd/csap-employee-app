"use client";

import { useState } from "react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Loader2, Trash2, Wifi } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Modal, FormField, inputCls } from "@/components/shared/modal";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DateField, TimeField } from "@/components/shared/pickers";
import { Segmented } from "@/components/shared/segmented";
import {
  useAdvanceBalance, useAttendanceRequest, useAttendanceRequestMeta, useCreateRemoteRequest, useDeleteMeta,
  useDeletePunchRequest, usePunchMeta, useRequestAdvance, useSinglePunchRequest,
} from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api/client";
import { fmtTime, money, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const today = () => format(new Date(), "yyyy-MM-dd");
const FALLBACK_REG = [
  { value: "MISSING_SWIPE", label: "Missing Swipe" },
  { value: "WRONG_PUNCH", label: "Wrong Punch" },
  { value: "DEVICE_ERROR", label: "Device Error" },
  { value: "ON_DUTY", label: "On Duty" },
  { value: "OTHER", label: "Other" },
];
const FALLBACK_DEL = [
  { value: "WRONG_PUNCH", label: "Wrong Punch" },
  { value: "DUPLICATE_PUNCH", label: "Duplicate Punch" },
  { value: "DEVICE_ERROR", label: "Device Error" },
  { value: "OTHER", label: "Other" },
];

type DialogProps = { open: boolean; onOpenChange: (o: boolean) => void };

function SubmitButton({ busy, children, disabled, className, destructive }: { busy: boolean; children: React.ReactNode; disabled?: boolean; className?: string; destructive?: boolean }) {
  return (
    <Button
      type="submit"
      disabled={busy || disabled}
      className={cn(
        "h-11 w-full rounded-full text-sm font-semibold text-white hover:brightness-110",
        destructive ? "bg-red-500/90 shadow-[0_8px_28px_-6px_rgb(239_68_68/0.5)] hover:bg-red-500/90" : "btn-violet",
        className,
      )}
    >
      {busy && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

function RemoteToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between tile px-4 py-3">
      <span className="flex items-center gap-2 text-sm"><Wifi className="size-4 text-blue-300" strokeWidth={1.75} /> Remote punch</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

/* ---------------- single punch ---------------- */
export function PunchRequestDialog(props: DialogProps & { defaultDate?: string }) {
  const { open, onOpenChange } = props;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Punch Request" description="Missed a punch? Request it and your admin will review it.">
      <PunchRequestForm {...props} />
    </Modal>
  );
}

function PunchRequestForm({ open, onOpenChange, defaultDate }: DialogProps & { defaultDate?: string }) {
  const { employeeId } = useAuth();
  const meta = usePunchMeta(open ? employeeId : null);
  const m = useSinglePunchRequest();
  const [date, setDate] = useState(defaultDate ?? today());
  const [time, setTime] = useState(() => format(new Date(), "HH:mm"));
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [remote, setRemote] = useState(false);

  const options = meta.data?.categorys?.length ? meta.data.categorys : FALLBACK_REG;

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!category) return toast.error("Select a category.");
          if (!date || !time) return toast.error("Choose a date and time.");
          m.mutate(
            { date, punch_time: time, category, note: note.trim(), is_remote: remote },
            {
              onSuccess: (r) => {
                toast.success(r.message ?? "Punch request submitted.");
                setNote("");
                onOpenChange(false);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          );
        }}
      >
        <FormField label="Category" required>
          <ChoiceSelect value={category} onChange={setCategory} options={options} placeholder="Select category" />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Date" required>
            <DateField max={today()} value={date} onChange={setDate} />
          </FormField>
          <FormField label="Time" required>
            <TimeField value={time} onChange={setTime} title="Select Punch Time" />
          </FormField>
        </div>
        <FormField label="Note">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why was the punch missed?" className="min-h-20 rounded-2xl border-white/[0.08] bg-white/[0.035] px-3.5 py-3 text-sm" />
        </FormField>
        {meta.data?.has_remote_request && <RemoteToggle checked={remote} onChange={setRemote} />}
        <p className="text-[11px] text-muted-foreground">The server decides whether this is a check-in or check-out from the day&apos;s punch sequence.</p>
        <SubmitButton busy={m.isPending}>Submit request</SubmitButton>
      </form>
    </>
  );
}

/* ---------------- in/out pair for a whole day ---------------- */
export function AttendanceRequestDialog(props: DialogProps & { date?: string }) {
  const { open, onOpenChange } = props;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Attendance Request" description="Regularise a day by requesting your check-in and check-out times.">
      <AttendanceRequestForm {...props} />
    </Modal>
  );
}

function AttendanceRequestForm({ open, onOpenChange, date: initialDate }: DialogProps & { date?: string }) {
  const { employeeId } = useAuth();
  const meta = useAttendanceRequestMeta(open ? employeeId : null);
  const m = useAttendanceRequest();
  const [date, setDate] = useState(initialDate ?? today());
  const [clockIn, setClockIn] = useState("09:00");
  const [clockOut, setClockOut] = useState("18:00");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [remote, setRemote] = useState(false);

  const options = meta.data?.category_choices?.length ? meta.data.category_choices : FALLBACK_REG;

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!category) return toast.error("Select a category.");
          if (!clockIn && !clockOut) return toast.error("Enter at least one time.");
          m.mutate(
            { date, clock_in: clockIn || undefined, clock_out: clockOut || undefined, category, note: note.trim(), is_remote: remote },
            {
              onSuccess: (r) => {
                toast.success(r.message ?? "Request submitted.");
                onOpenChange(false);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          );
        }}
      >
        <FormField label="Date" required>
          <DateField max={today()} value={date} onChange={setDate} />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Check in">
            <TimeField value={clockIn} onChange={setClockIn} onClear={() => setClockIn("")} placeholder="--:--" title="Check-in Time" />
          </FormField>
          <FormField label="Check out">
            <TimeField value={clockOut} onChange={setClockOut} onClear={() => setClockOut("")} placeholder="--:--" title="Check-out Time" />
          </FormField>
        </div>
        <FormField label="Category" required>
          <ChoiceSelect value={category} onChange={setCategory} options={options} placeholder="Select category" />
        </FormField>
        <FormField label="Reason">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a short reason" className="min-h-20 rounded-2xl border-white/[0.08] bg-white/[0.035] px-3.5 py-3 text-sm" />
        </FormField>
        {meta.data?.has_remote_request && <RemoteToggle checked={remote} onChange={setRemote} />}
        <SubmitButton busy={m.isPending}>Submit request</SubmitButton>
      </form>
    </>
  );
}

/* ---------------- delete punch (needs admin approval) ---------------- */
export function DeletePunchDialog(props: DialogProps & { punchIso: string | null; label?: string }) {
  const { open, onOpenChange, punchIso, label } = props;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Delete Punch" description={<>Request removal of the <b className="text-foreground">{label ?? (punchIso ? fmtTime(punchIso) : "")}</b> punch. An admin must approve it.</>}>
      <DeletePunchForm {...props} />
    </Modal>
  );
}

function DeletePunchForm({ open, onOpenChange, punchIso, label }: DialogProps & { punchIso: string | null; label?: string }) {
  const { employeeId } = useAuth();
  const meta = useDeleteMeta(open ? employeeId : null);
  const m = useDeletePunchRequest();
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const options = meta.data?.category_choices?.length ? meta.data.category_choices : FALLBACK_DEL;
  const punchLabel = label ?? (punchIso ? fmtTime(punchIso) : "this");

  return (
    <>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this punch?"
        description={<>A request to remove the <b className="text-foreground">{punchLabel}</b> punch will be sent to your admin for approval.</>}
        confirmLabel="Yes, request deletion"
        destructive
        icon={<Trash2 />}
        onConfirm={async () => {
          if (!punchIso) return;
          try {
            const r = await m.mutateAsync({ punch_time_iso: punchIso, category, request_note: note.trim() });
            toast.success(r.message ?? "Delete request submitted.");
            setNote("");
            onOpenChange(false);
          } catch (err) {
            toast.error(errorMessage(err));
            throw err;
          }
        }}
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!punchIso) return;
          if (!category) return toast.error("Select a reason.");
          if (category === "OTHER" && !note.trim()) return toast.error("Add a reason for 'Other'.");
          setConfirming(true);
        }}
      >
        <FormField label="Reason" required>
          <ChoiceSelect value={category} onChange={setCategory} options={options} placeholder="Select category" />
        </FormField>
        {category === "OTHER" && (
          <FormField label="Details" required>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Explain why this punch should be removed" className="min-h-20 rounded-2xl border-white/[0.08] bg-white/[0.035] px-3.5 py-3 text-sm" />
          </FormField>
        )}
        <SubmitButton busy={m.isPending} destructive>Request deletion</SubmitButton>
      </form>
    </>
  );
}

/* ---------------- advance salary ---------------- */
export function AdvanceSalaryDialog(props: DialogProps) {
  const { open, onOpenChange } = props;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="How much do you need?">
      <AdvanceSalaryForm {...props} />
    </Modal>
  );
}

function AdvanceSalaryForm({ open, onOpenChange }: DialogProps) {
  const bal = useAdvanceBalance(open);
  const m = useRequestAdvance();
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const available = toNumber(bal.data?.available_balance);
  const noBalance = bal.isSuccess && available <= 0;
  const over = toNumber(amount) > available;

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!amount || toNumber(amount) <= 0) return toast.error("Enter an amount.");
          if (!purpose.trim()) return toast.error("Enter the purpose.");
          m.mutate(
            { amount, purpose: purpose.trim() },
            {
              onSuccess: (r) => {
                toast.success(r.message ?? "Advance requested.");
                setAmount("");
                setPurpose("");
                onOpenChange(false);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          );
        }}
      >
        <div className="tile grid grid-cols-2 divide-x divide-white/[0.07] py-3.5 text-center">
          <div>
            <p className="text-[11px] text-white/55">Max. advance amount</p>
            <p className="mt-1 text-lg font-semibold text-teal-300 tabular">{bal.isLoading ? "…" : money(bal.data?.max_advance_amount)}</p>
          </div>
          <div>
            <p className="text-[11px] text-white/55">Available balance</p>
            <p className="mt-1 text-lg font-semibold text-teal-300 tabular">{bal.isLoading ? "…" : money(bal.data?.available_balance)}</p>
          </div>
        </div>
        {bal.isError && <p className="text-center text-sm text-destructive">{errorMessage(bal.error)}</p>}
        <FormField label="Amount" required hint={over ? <span className="text-destructive">Amount exceeds your available balance.</span> : undefined}>
          <Input inputMode="decimal" placeholder="Enter amount" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} disabled={noBalance} />
        </FormField>
        <FormField label="Purpose" required>
          <Textarea maxLength={255} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Enter purpose" className="min-h-20 rounded-2xl border-white/[0.08] bg-white/[0.035] px-3.5 py-3 text-sm" disabled={noBalance} />
        </FormField>
        <SubmitButton busy={m.isPending} disabled={noBalance || over || bal.isError}>Request Advance</SubmitButton>
        {noBalance && <p className="text-center text-sm text-destructive">You do not have enough balance to request an advance.</p>}
      </form>
    </>
  );
}

/* ---------------- remote work ---------------- */
const DAY_TYPES = [
  { value: "FULL", label: "Full Day" },
  { value: "FIRST_HALF", label: "First Half" },
  { value: "SECOND_HALF", label: "Second Half" },
];

export function RemoteWorkDialog(props: DialogProps) {
  const { open, onOpenChange } = props;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Remote Work Request" description="Ask to work remotely for one or more days.">
      <RemoteWorkForm {...props} />
    </Modal>
  );
}

function RemoteWorkForm({ onOpenChange }: DialogProps) {
  const m = useCreateRemoteRequest();
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(today());
  const [startType, setStartType] = useState("FULL");
  const [endType, setEndType] = useState("FULL");
  const [reason, setReason] = useState("");
  const single = start === end;

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (end < start) return toast.error("End date can't be before the start date.");
          m.mutate(
            { start_date: start, end_date: end, start_day_type: startType, end_day_type: single ? startType : endType, reason: reason.trim() },
            {
              onSuccess: (r) => {
                toast.success(r.message ?? "Remote work requested.");
                setReason("");
                onOpenChange(false);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          );
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Start date" required>
            <DateField value={start} onChange={(v) => { setStart(v); if (v > end) setEnd(v); }} />
          </FormField>
          <FormField label="End date" required>
            <DateField min={start} value={end} onChange={setEnd} />
          </FormField>
        </div>
        <SessionSwitch single={single} startType={startType} endType={endType} onStart={setStartType} onEnd={setEndType} />
        <DayCount days={countDays(start, end, startType, single ? startType : endType)} />
        <FormField label="Reason">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you need to work remotely?" className="min-h-20 rounded-2xl border-white/[0.08] bg-white/[0.035] px-3.5 py-3 text-sm" />
        </FormField>
        <SubmitButton busy={m.isPending}>Submit request</SubmitButton>
      </form>
    </>
  );
}

/* ---------------- shared session switch + day count ---------------- */
export function countDays(start: string, end: string, startType: string, endType: string) {
  if (!start || !end || end < start) return 0;
  const n = differenceInCalendarDays(parseISO(end), parseISO(start)) + 1;
  if (n === 1) return startType === "FULL" ? 1 : 0.5;
  return n - (startType === "FULL" ? 0 : 0.5) - (endType === "FULL" ? 0 : 0.5);
}

export function SessionSwitch({
  single, startType, endType, onStart, onEnd,
}: { single: boolean; startType: string; endType: string; onStart: (v: string) => void; onEnd: (v: string) => void }) {
  return (
    <div className="space-y-4">
      <FormField label={single ? "Session" : "Start day"}>
        <Segmented className="w-full" value={startType} onChange={onStart} options={DAY_TYPES} />
      </FormField>
      <AnimatePresence initial={false}>
        {!single && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <FormField label="End day">
              <Segmented className="w-full" value={endType} onChange={onEnd} options={DAY_TYPES} />
            </FormField>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DayCount({ days, note = "Auto calculated" }: { days: number; note?: string }) {
  return (
    <motion.p
      key={days}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1.5 text-xs"
    >
      <CalendarClock className="size-3.5 text-violet-300" />
      <b className="font-semibold">{days} {days === 1 ? "Day" : "Days"}</b>
      <span className="text-muted-foreground">{note}</span>
    </motion.p>
  );
}
