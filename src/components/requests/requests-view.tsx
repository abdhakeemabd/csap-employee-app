"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { format } from "date-fns";
import { CalendarDays, Check, ChevronDown, Clock3, Fingerprint, HandCoins, Plus, Wifi } from "lucide-react";
import { useFeatures, useRequests } from "@/lib/api/hooks";
import type { AnyRequest, ReqStatus } from "@/lib/api/types";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { currentYM, shiftYM, type YM } from "@/components/shared/month-picker";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdvanceSalaryDialog, AttendanceRequestDialog, PunchRequestDialog, RemoteWorkDialog } from "./dialogs";

type Kind = "all" | AnyRequest["type"];
type StatusFilter = "ALL" | Exclude<ReqStatus, "CANCELLED">;

const TYPE_LABEL: Record<AnyRequest["type"], string> = {
  attendance: "Attendance",
  delete_punch: "Delete punch",
  remote: "Remote",
  advance_salary: "Advance",
};

export function RequestsView() {
  const [ym, setYm] = useState<YM>(currentYM);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [kind, setKind] = useState<Kind>("all");
  const [open, setOpen] = useState<AnyRequest | null>(null);
  // Fetch every status once; status chips filter client-side so they can show counts.
  const q = useRequests(ym.year, ym.month, "ALL");

  const all = useMemo<AnyRequest[]>(() => {
    if (!q.data) return [];
    return [...q.data.attendance, ...q.data.delete_punch, ...q.data.remote, ...q.data.advance_salary].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }, [q.data]);

  const byStatus = status === "ALL" ? all : all.filter((r) => r.status === status);
  const byKind = kind === "all" ? all : all.filter((r) => r.type === kind);
  const list = byStatus.filter((r) => kind === "all" || r.type === kind);
  const typeCount = (t: Kind) => (t === "all" ? byStatus.length : byStatus.filter((r) => r.type === t).length);
  const statusCount = (s: StatusFilter) => (s === "ALL" ? byKind.length : byKind.filter((r) => r.status === s).length);

  return (
    <div>
      <PageHeader title="Requests" actions={<NewRequestMenu />} />

      {/* Type tabs */}
      <div className="no-scrollbar -mx-1 mb-5 overflow-x-auto px-1">
        <div className="inline-flex gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] p-[5px]">
          {(["all", "attendance", "delete_punch", "remote", "advance_salary"] as Kind[]).map((t) => {
            const active = kind === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setKind(t)}
                aria-pressed={active}
                className={cn(
                  "relative flex h-10 shrink-0 items-center gap-2 rounded-full pr-2.5 pl-[18px] text-sm leading-[18px] font-medium whitespace-nowrap transition-colors",
                  active ? "text-white" : "text-white/60 hover:text-white",
                )}
              >
                {active && <motion.span layoutId="req-type" className="btn-violet absolute inset-0 rounded-full" transition={{ type: "spring", bounce: 0.15, duration: 0.45 }} />}
                <span className="relative">{t === "all" ? "All" : TYPE_LABEL[t]}</span>
                <span className={cn("relative grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-[11px] leading-[14px] tabular", active ? "bg-white/20" : "bg-white/[0.07] text-white/60")}>
                  {typeCount(t)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status chips + month */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "PENDING", "APPROVED", "REJECTED"] as StatusFilter[]).map((s) => {
            const active = status === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={active}
                className={cn(
                  "flex h-[42px] items-center gap-2 rounded-full border px-[18px] text-sm leading-[18px] font-medium transition-colors",
                  active ? "border-white bg-white text-[#131217]" : "border-white/[0.08] bg-white/[0.035] text-white/80 hover:bg-white/[0.07]",
                )}
              >
                {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
                <span className={cn("text-xs leading-[15px] tabular", active ? "text-[#131217]/55" : "text-white/40")}>{statusCount(s)}</span>
              </button>
            );
          })}
        </div>
        <MonthMenu value={ym} onChange={setYm} />
      </div>

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {q.isLoading && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[174px] rounded-[28px]" />)}
        {q.data && list.length === 0 && (
          <EmptyState
            className="sm:col-span-2 lg:col-span-4"
            title="No requests found"
            description="Try another month or filter. Leave requests live on the Leave page."
            action={<Link href="/leave" className="inline-flex items-center gap-2 text-sm font-medium text-violet-300 hover:text-white"><CalendarDays className="size-4" /> Go to Leave</Link>}
          />
        )}
        <AnimatePresence mode="popLayout">
          {list.map((r, i) => (
            <motion.div key={r.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
              <RequestCard r={r} onOpen={() => setOpen(r)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <RequestDetail r={open} onOpenChange={(v) => !v && setOpen(null)} />
    </div>
  );
}

/* ---------- card ---------- */

function cardTitle(r: AnyRequest) {
  const base = r.type === "delete_punch" ? r.category || r.title || "Delete punch" : r.title;
  return r.date_display && !base.includes(r.date_display) ? `${base} · ${r.date_display}` : base;
}

function cardSubtitle(r: AnyRequest) {
  const parts: string[] = [];
  if (r.type === "attendance" || r.type === "delete_punch") {
    if (r.clock_in && r.clock_in !== "--") parts.push(r.clock_out && r.clock_out !== "--" ? `${r.clock_in} → ${r.clock_out}` : r.clock_in);
  }
  if (r.type === "advance_salary" && r.amount) parts.push(r.amount);
  if (r.type === "remote" && r.total_days) parts.push(r.total_days);
  if (r.subtitle && !parts.includes(r.subtitle) && r.subtitle !== r.title) parts.push(r.subtitle);
  return parts.join(" · ") || r.reason || "—";
}

function RequestCard({ r, onOpen }: { r: AnyRequest; onOpen: () => void }) {
  return (
    <Surface
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      className="flex h-full min-h-[174px] cursor-pointer flex-col p-[22px] transition-colors outline-none hover:border-white/[0.14] focus-visible:ring-2 focus-visible:ring-violet-400/50"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex h-7 items-center truncate rounded-full bg-white/[0.07] px-3 text-xs leading-[15px] text-white/70">
          {r.type === "attendance" && r.category ? r.category : TYPE_LABEL[r.type]}
        </span>
        <StatusPill status={r.status} className="h-7 px-3 text-xs" />
      </div>
      <p className="mt-[14px] truncate text-[15px] leading-[22px] font-semibold">{cardTitle(r)}</p>
      <p className="mt-1 truncate text-[13px] leading-[17px] text-white/55">{cardSubtitle(r)}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-[27px] text-xs leading-[15px] text-white/40">
        <span className="tabular">REQ-{r.raw_id}</span>
        <span>Raised {fmtDate(r.created_at, "d MMM")}</span>
      </div>
    </Surface>
  );
}

/* ---------- detail ---------- */

function RequestDetail({ r, onOpenChange }: { r: AnyRequest | null; onOpenChange: (v: boolean) => void }) {
  const rows: [string, string][] = [];
  if (r) {
    rows.push(["Type", TYPE_LABEL[r.type]]);
    if ("category" in r && r.category) rows.push(["Category", r.category]);
    if (r.date_display) rows.push(["Date", r.date_display]);
    if (r.type === "attendance" || r.type === "delete_punch") {
      rows.push(["Check-in", r.clock_in || "—"]);
      if (r.clock_out && r.clock_out !== "--") rows.push(["Check-out", r.clock_out]);
    }
    if (r.type === "remote") {
      rows.push(["From", r.from_date], ["To", r.to_date], ["Days", r.total_days]);
    }
    if (r.type === "advance_salary") rows.push(["Amount", r.amount]);
    rows.push(["Raised", fmtDate(r.created_at, "d MMM yyyy, hh:mm a")]);
  }
  return (
    <Modal open={!!r} onOpenChange={onOpenChange} title={r ? cardTitle(r) : ""} description={r ? `REQ-${r.raw_id}` : undefined}>
      {r && (
        <div className="space-y-4">
          <StatusPill status={r.status} className="h-7 px-3 text-xs" />
          <div className="tile divide-y divide-white/[0.06]">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="text-white/55">{k}</span>
                <span className="text-right font-medium">{v || "—"}</span>
              </div>
            ))}
          </div>
          {r.reason && (
            <div>
              <p className="mb-1 text-xs text-white/40">Reason</p>
              <p className="text-sm text-white/80">{r.reason}</p>
            </div>
          )}
          {r.admins_note && (
            <div className="tile px-4 py-3">
              <p className="mb-1 text-xs text-white/40">Admin note</p>
              <p className="text-sm text-white/80">{r.admins_note}</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ---------- header actions ---------- */

function NewRequestMenu() {
  const f = useFeatures();
  const router = useRouter();
  const [dialog, setDialog] = useState<"attendance" | "punch" | "remote" | "advance" | null>(null);
  const close = (v: boolean) => !v && setDialog(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="violet" size="xl" className="px-6" />}>
          <Plus strokeWidth={2} /> New request
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-2xl p-1.5">
          {f.attendance_request && <DropdownMenuItem className="rounded-xl px-3 py-2" onClick={() => setDialog("attendance")}><Clock3 /> Attendance request</DropdownMenuItem>}
          {f.punch_request && <DropdownMenuItem className="rounded-xl px-3 py-2" onClick={() => setDialog("punch")}><Fingerprint /> Punch request</DropdownMenuItem>}
          {f.remote_work_request && <DropdownMenuItem className="rounded-xl px-3 py-2" onClick={() => setDialog("remote")}><Wifi /> Remote work</DropdownMenuItem>}
          {f.advance_salary_request && <DropdownMenuItem className="rounded-xl px-3 py-2" onClick={() => setDialog("advance")}><HandCoins /> Advance salary</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="rounded-xl px-3 py-2" onClick={() => router.push("/leave")}><CalendarDays /> Apply for leave</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AttendanceRequestDialog open={dialog === "attendance"} onOpenChange={close} />
      <PunchRequestDialog open={dialog === "punch"} onOpenChange={close} />
      <RemoteWorkDialog open={dialog === "remote"} onOpenChange={close} />
      <AdvanceSalaryDialog open={dialog === "advance"} onOpenChange={close} />
    </>
  );
}

function MonthMenu({ value, onChange }: { value: YM; onChange: (v: YM) => void }) {
  const cur = currentYM();
  const months = Array.from({ length: 24 }, (_, i) => shiftYM(cur, -i));
  const label = (v: YM) => format(new Date(v.year, v.month - 1, 1), "MMMM yyyy");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.035] pr-[15px] pl-[17px] text-sm leading-[18px] font-medium outline-none transition-colors hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-violet-400/50">
        <CalendarDays className="size-[15px] text-white/70" strokeWidth={1.75} />
        <span className="min-w-[106px] text-left tabular">{label(value)}</span>
        <ChevronDown className="size-3.5 text-white/55" strokeWidth={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="max-h-80 w-52 rounded-2xl p-1.5">
        {months.map((m) => {
          const active = m.year === value.year && m.month === value.month;
          return (
            <DropdownMenuItem key={`${m.year}-${m.month}`} className="justify-between rounded-xl px-3 py-2" onClick={() => onChange(m)}>
              {label(m)}
              {active && <Check className="text-violet-300" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
