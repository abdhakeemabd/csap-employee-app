"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Clock3, HandCoins, Search, Trash2, Wifi } from "lucide-react";
import { useRequests } from "@/lib/api/hooks";
import type { AnyRequest } from "@/lib/api/types";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { MonthPicker, currentYM, type YM } from "@/components/shared/month-picker";
import { Segmented } from "@/components/shared/segmented";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { fromNow } from "@/lib/format";
import { cn } from "@/lib/utils";

type Kind = "all" | AnyRequest["type"];

const META: Record<AnyRequest["type"], { label: string; icon: typeof Clock3; tone: string }> = {
  attendance: { label: "Attendance", icon: Clock3, tone: "bg-success/15 text-success" },
  delete_punch: { label: "Delete punch", icon: Trash2, tone: "bg-destructive/15 text-destructive" },
  remote: { label: "Remote", icon: Wifi, tone: "bg-info/15 text-info" },
  advance_salary: { label: "Advance", icon: HandCoins, tone: "bg-warning/15 text-warning" },
};

export function RequestsView() {
  const [ym, setYm] = useState<YM>(currentYM);
  const [status, setStatus] = useState("ALL");
  const [kind, setKind] = useState<Kind>("all");
  const [search, setSearch] = useState("");
  const q = useRequests(ym.year, ym.month, status);

  const all = useMemo<AnyRequest[]>(() => {
    if (!q.data) return [];
    return [...q.data.attendance, ...q.data.delete_punch, ...q.data.remote, ...q.data.advance_salary].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }, [q.data]);

  const list = all.filter((r) => {
    if (kind !== "all" && r.type !== kind) return false;
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return [r.title, r.subtitle, r.reason, "category" in r ? r.category : "", r.admins_note ?? ""].some((x) => x?.toLowerCase().includes(s));
  });
  const count = (t: AnyRequest["type"]) => all.filter((r) => r.type === t).length;

  return (
    <div>
      <PageHeader title="My Requests" subtitle="Track everything you have raised" actions={<MonthPicker value={ym} onChange={setYm} />} />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search requests" className="h-10 rounded-xl border-white/10 bg-card pl-9 text-sm" />
        </div>
        <ChoiceSelect
          className="bg-card sm:w-48"
          value={status}
          onChange={setStatus}
          options={[
            { value: "ALL", label: "All statuses" },
            { value: "PENDING", label: "Pending" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
          ]}
        />
      </div>

      <Segmented
        className="mb-5"
        value={kind}
        onChange={setKind}
        options={[
          { value: "all", label: "All", count: all.length },
          { value: "attendance", label: "Attendance", count: count("attendance") },
          { value: "delete_punch", label: "Delete punch", count: count("delete_punch") },
          { value: "remote", label: "Remote", count: count("remote") },
          { value: "advance_salary", label: "Advance", count: count("advance_salary") },
        ]}
      />

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      <div className="grid gap-3 lg:grid-cols-2">
        {q.isLoading && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        {q.data && list.length === 0 && (
          <EmptyState className="lg:col-span-2" title="No requests found" description="Try another month or filter. Leave requests live on the Leave page." action={<Link href="/leave" className="inline-flex items-center gap-2 text-sm font-medium text-info"><CalendarDays className="size-4" /> Go to Leave</Link>} />
        )}
        <AnimatePresence mode="popLayout">
          {list.map((r, i) => (
            <motion.div key={r.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
              <RequestCard r={r} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function RequestCard({ r }: { r: AnyRequest }) {
  const meta = META[r.type];
  const Icon = meta.icon;
  return (
    <Surface className="h-full p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", meta.tone)}><Icon className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.type === "delete_punch" ? "Delete Punch" : r.title}</p>
              <p className="truncate text-xs text-muted-foreground">{r.subtitle}</p>
            </div>
            <StatusPill status={r.status} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {"category" in r && r.category && <Tag>{r.category}</Tag>}
            {(r.type === "attendance" || r.type === "delete_punch") && (
              <Tag>{r.clock_in}{r.clock_out !== "--" && ` → ${r.clock_out}`}</Tag>
            )}
            {r.type === "remote" && <Tag>{r.total_days}</Tag>}
            {r.type === "advance_salary" && <Tag className="font-semibold text-warning">{r.amount}</Tag>}
            <Tag>{fromNow(r.created_at)}</Tag>
          </div>
          {r.reason && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{r.reason}</p>}
          {r.admins_note && <p className="mt-2 rounded-xl bg-white/[0.03] px-3 py-2 text-xs text-muted-foreground">Admin: {r.admins_note}</p>}
        </div>
      </div>
    </Surface>
  );
}
const Tag = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={cn("rounded-lg bg-white/[0.05] px-2 py-1 text-muted-foreground", className)}>{children}</span>
);
