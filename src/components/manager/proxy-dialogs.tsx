"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Modal, FormField, inputCls } from "@/components/shared/modal";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DateField, FileDrop, TimeField } from "@/components/shared/pickers";
import { DayCount, SessionSwitch, countDays } from "@/components/requests/dialogs";
import {
  useProxyAdvance, useProxyAdvanceMeta, useProxyApplyLeave, useProxyDeletePunch, useProxyLeaveTypes, useProxyMeta,
  useProxyPairPunch, useProxySinglePunch,
} from "@/lib/api/manager-hooks";
import { errorMessage } from "@/lib/api/client";
import { money, toNumber } from "@/lib/format";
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

type Base = { open: boolean; onOpenChange: (o: boolean) => void; empId: number; empName: string };
const area = "min-h-20 rounded-xl border-white/10 bg-background/60 px-3 py-2.5 text-sm";

function Submit({ busy, children, disabled, danger }: { busy: boolean; children: React.ReactNode; disabled?: boolean; danger?: boolean }) {
  return (
    <Button
      type="submit"
      disabled={busy || disabled}
      className={cn(
        "h-10 w-full rounded-xl bg-gradient-to-r text-sm font-semibold shadow-md",
        danger ? "from-destructive to-rose-500 shadow-destructive/25" : "from-primary to-violet-500 shadow-primary/25",
      )}
    >
      {busy && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

function done(onOpenChange: (o: boolean) => void) {
  return {
    onSuccess: (r: { message?: string }) => {
      toast.success(r.message ?? "Submitted.");
      onOpenChange(false);
    },
    onError: (e: unknown) => toast.error(errorMessage(e)),
  };
}

/* ---------------- single punch ---------------- */
export function ProxyPunchDialog(props: Base) {
  return (
    <Modal open={props.open} onOpenChange={props.onOpenChange} title="Add Punch" description={<>Add a missed punch for <b className="text-foreground">{props.empName}</b>. It goes for approval.</>}>
      <ProxyPunchForm {...props} />
    </Modal>
  );
}
function ProxyPunchForm({ open, onOpenChange, empId }: Base) {
  const meta = useProxyMeta(open ? "punch" : null, empId);
  const m = useProxySinglePunch();
  const [date, setDate] = useState(today());
  const [time, setTime] = useState(() => format(new Date(), "HH:mm"));
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const options = meta.data?.category_choices?.length ? meta.data.category_choices : FALLBACK_REG;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!category) return toast.error("Select a category.");
        m.mutate({ empId, date, punch_time: time, category, note: note.trim(), is_remote: false }, done(onOpenChange));
      }}
    >
      <FormField label="Category" required><ChoiceSelect value={category} onChange={setCategory} options={options} placeholder="Select category" /></FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Date" required><DateField max={today()} value={date} onChange={setDate} /></FormField>
        <FormField label="Time" required><TimeField value={time} onChange={setTime} title="Punch Time" /></FormField>
      </div>
      <FormField label="Note"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why was the punch missed?" className={area} /></FormField>
      <Submit busy={m.isPending}>Submit punch</Submit>
    </form>
  );
}

/* ---------------- in/out pair ---------------- */
export function ProxyAttendanceDialog(props: Base & { date?: string }) {
  return (
    <Modal open={props.open} onOpenChange={props.onOpenChange} title="Attendance Request" description={<>Regularise a day for <b className="text-foreground">{props.empName}</b>.</>}>
      <ProxyAttendanceForm {...props} />
    </Modal>
  );
}
function ProxyAttendanceForm({ open, onOpenChange, empId, date: initial }: Base & { date?: string }) {
  const meta = useProxyMeta(open ? "pair" : null, empId);
  const m = useProxyPairPunch();
  const [date, setDate] = useState(initial ?? today());
  const [clockIn, setClockIn] = useState("09:00");
  const [clockOut, setClockOut] = useState("18:00");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const options = meta.data?.category_choices?.length ? meta.data.category_choices : FALLBACK_REG;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!category) return toast.error("Select a category.");
        if (!clockIn && !clockOut) return toast.error("Enter at least one time.");
        m.mutate({ empId, date, clock_in: clockIn || undefined, clock_out: clockOut || undefined, category, note: note.trim(), is_remote: false }, done(onOpenChange));
      }}
    >
      <FormField label="Date" required><DateField max={today()} value={date} onChange={setDate} /></FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Check in"><TimeField value={clockIn} onChange={setClockIn} onClear={() => setClockIn("")} placeholder="--:--" title="Check-in Time" /></FormField>
        <FormField label="Check out"><TimeField value={clockOut} onChange={setClockOut} onClear={() => setClockOut("")} placeholder="--:--" title="Check-out Time" /></FormField>
      </div>
      <FormField label="Category" required><ChoiceSelect value={category} onChange={setCategory} options={options} placeholder="Select category" /></FormField>
      <FormField label="Reason"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a short reason" className={area} /></FormField>
      <Submit busy={m.isPending}>Submit request</Submit>
    </form>
  );
}

/* ---------------- delete punch ---------------- */
export function ProxyDeletePunchDialog(props: Base & { punchIso: string | null; label?: string }) {
  return (
    <Modal open={props.open} onOpenChange={props.onOpenChange} title="Delete Punch" description={<>Request removal of <b className="text-foreground">{props.empName}</b>&apos;s <b className="text-foreground">{props.label}</b> punch.</>}>
      <ProxyDeleteForm {...props} />
    </Modal>
  );
}
function ProxyDeleteForm({ open, onOpenChange, empId, empName, punchIso, label }: Base & { punchIso: string | null; label?: string }) {
  const meta = useProxyMeta(open ? "delete" : null, empId);
  const m = useProxyDeletePunch();
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const options = meta.data?.category_choices?.length ? meta.data.category_choices : FALLBACK_DEL;
  return (
    <>
    <ConfirmDialog
      open={confirming}
      onOpenChange={setConfirming}
      title="Delete this punch?"
      description={<>A request to remove {empName}&apos;s <b className="text-foreground">{label ?? "selected"}</b> punch will be submitted.</>}
      confirmLabel="Yes, request deletion"
      destructive
      icon={<Trash2 />}
      onConfirm={async () => {
        if (!punchIso) return;
        try {
          const r = await m.mutateAsync({ empId, punch_time_iso: punchIso, category, request_note: note.trim() });
          toast.success(r.message ?? "Delete request submitted.");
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
        if (category === "OTHER" && !note.trim()) return toast.error("Add details for 'Other'.");
        setConfirming(true);
      }}
    >
      <FormField label="Reason" required><ChoiceSelect value={category} onChange={setCategory} options={options} placeholder="Select reason" /></FormField>
      {category === "OTHER" && (
        <FormField label="Details" required><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why should this punch be removed?" className={area} /></FormField>
      )}
      <Submit busy={m.isPending} danger>Request deletion</Submit>
    </form>
    </>
  );
}

/* ---------------- apply leave ---------------- */
export function ProxyLeaveDialog(props: Base) {
  return (
    <Modal open={props.open} onOpenChange={props.onOpenChange} title="Apply Leave" description={<>Apply leave on behalf of <b className="text-foreground">{props.empName}</b>.</>}>
      <ProxyLeaveForm {...props} />
    </Modal>
  );
}
function ProxyLeaveForm({ open, onOpenChange, empId }: Base) {
  const types = useProxyLeaveTypes(open ? empId : null);
  const m = useProxyApplyLeave();
  const [type, setType] = useState("");
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [startType, setStartType] = useState("FULL");
  const [endType, setEndType] = useState("FULL");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const single = from === to;
  const options = (types.data ?? []).map((t) => ({ value: String(t.id), label: t.leave_name }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!type) return toast.error("Select a leave type.");
        if (!reason.trim()) return toast.error("Add a reason.");
        if (to < from) return toast.error("End date can't be before the start date.");
        const fd = new FormData();
        fd.append("employee_id", String(empId));
        fd.append("leave_type", type);
        fd.append("from_date", from);
        fd.append("to_date", to);
        fd.append("start_day_type", startType);
        fd.append("end_day_type", single ? startType : endType);
        fd.append("reason", reason.trim());
        if (file) fd.append("medical_certificate", file);
        m.mutate(fd, done(onOpenChange));
      }}
    >
      <FormField label="Leave type" required>
        {types.isSuccess && !options.length ? (
          <p className="rounded-xl border border-white/10 px-3 py-2.5 text-xs text-muted-foreground">No leave is allocated to this employee yet.</p>
        ) : (
          <ChoiceSelect value={type} onChange={setType} options={options} placeholder={types.isLoading ? "Loading…" : "Select leave type"} />
        )}
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="From" required><DateField value={from} onChange={(v) => { setFrom(v); if (v > to) setTo(v); }} /></FormField>
        <FormField label="To" required><DateField min={from} value={to} onChange={setTo} /></FormField>
      </div>
      <SessionSwitch single={single} startType={startType} endType={endType} onStart={setStartType} onEnd={setEndType} />
      <DayCount days={countDays(from, to, startType, single ? startType : endType)} note="Before holidays & week-offs" />
      <FormField label="Reason" required><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the leave" className={area} /></FormField>
      <FormField label="Attachment" hint="Optional — e.g. a medical certificate."><FileDrop file={file} onChange={setFile} onError={(msg) => toast.error(msg)} /></FormField>
      <Submit busy={m.isPending} disabled={types.isSuccess && !options.length}>Apply leave</Submit>
    </form>
  );
}

/* ---------------- advance salary ---------------- */
export function ProxyAdvanceDialog(props: Base) {
  return (
    <Modal open={props.open} onOpenChange={props.onOpenChange} title="Advance Salary" description={<>Request an advance for <b className="text-foreground">{props.empName}</b>.</>}>
      <ProxyAdvanceForm {...props} />
    </Modal>
  );
}
function ProxyAdvanceForm({ open, onOpenChange, empId }: Base) {
  const meta = useProxyAdvanceMeta(open ? empId : null);
  const m = useProxyAdvance();
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const bal = meta.data?.balance;
  const available = toNumber(bal?.available_balance);
  const noBalance = meta.isSuccess && available <= 0;
  const over = toNumber(amount) > available;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!amount || toNumber(amount) <= 0) return toast.error("Enter an amount.");
        if (!purpose.trim()) return toast.error("Enter the purpose.");
        m.mutate({ empId, amount, purpose: purpose.trim() }, done(onOpenChange));
      }}
    >
      <div className="grid grid-cols-2 divide-x divide-white/10 rounded-xl border border-white/10 bg-background/40 py-3 text-center">
        <div>
          <p className="text-[11px] text-muted-foreground">Max. advance</p>
          <p className="mt-1 text-lg font-bold text-info">{meta.isLoading ? "…" : money(bal?.max_advance_amount)}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Available</p>
          <p className="mt-1 text-lg font-bold text-info">{meta.isLoading ? "…" : money(bal?.available_balance)}</p>
        </div>
      </div>
      {meta.isError && <p className="text-center text-sm text-destructive">{errorMessage(meta.error)}</p>}
      <FormField label="Amount" required hint={over ? <span className="text-destructive">Amount exceeds the available balance.</span> : undefined}>
        <Input inputMode="decimal" placeholder="Enter amount" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} className={inputCls} disabled={noBalance} />
      </FormField>
      <FormField label="Purpose" required>
        <Textarea maxLength={255} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Enter purpose" className={area} disabled={noBalance} />
      </FormField>
      <Submit busy={m.isPending} disabled={noBalance || over || meta.isError}>Request advance</Submit>
      {noBalance && <p className="text-center text-sm text-destructive">No advance balance is available for this employee.</p>}
    </form>
  );
}
