"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { BellRing, CalendarDays, CheckCheck, ChevronRight, Clock3, Loader2, Trash2, WalletCards, Wifi } from "lucide-react";
import { toast } from "sonner";
import { useMarkRead, useNotifications } from "@/lib/api/hooks";
import type { NotificationItem, Role } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api/client";
import { fromNow } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Where a notification opens; managers and admins act on requests from their Approvals screen. */
export function route(n: NotificationItem, role: Role = "EMPLOYEE") {
  const t = `${n.notification_type} ${n.screen} ${n.module ?? ""}`.toUpperCase();
  if (role !== "EMPLOYEE") {
    const base = role === "BRANCH" ? "/manager" : "/admin";
    if (t.includes("LEAVE")) return `${base}/approvals?tab=leave`;
    if (t.includes("REMOTE")) return `${base}/approvals?tab=remote`;
    if (t.includes("LOG_DELETE")) return `${base}/approvals?tab=delete_punch`;
    if (t.includes("PUNCH")) return `${base}/approvals?tab=attendance`;
    if (role === "COMPANY" && t.includes("ADVANCE")) return "/admin/approvals?tab=advance";
    if (t.includes("TIME") || t.includes("ATTENDANCE")) return `${base}/attendance`;
    return null;
  }
  if (t.includes("LEAVE")) return "/leave";
  if (t.includes("SALARY") || t.includes("PAYSLIP") || t.includes("PAYROLL")) return "/salary";
  if (t.includes("REMOTE") || t.includes("LOG_DELETE") || t.includes("PUNCH")) return "/requests";
  if (t.includes("TIME") || t.includes("ATTENDANCE")) return "/attendance";
  return null;
}

export function iconFor(n: NotificationItem) {
  const t = `${n.notification_type} ${n.screen}`.toUpperCase();
  if (t.includes("LEAVE")) return CalendarDays;
  if (t.includes("SALARY") || t.includes("PAYSLIP")) return WalletCards;
  if (t.includes("REMOTE")) return Wifi;
  if (t.includes("DELETE")) return Trash2;
  if (t.includes("PUNCH") || t.includes("ATTENDANCE") || t.includes("TIME")) return Clock3;
  return BellRing;
}

export function toneFor(status: string) {
  const s = status.toUpperCase();
  if (s.includes("REJECT") || s.includes("CANCEL")) return "from-orange-400 to-rose-500";
  if (s.includes("APPROV") || s.includes("PAID")) return "from-fuchsia-500 to-indigo-500";
  return "from-violet-500 to-purple-700";
}

export function NotificationsView() {
  const router = useRouter();
  const q = useNotifications();
  const role = useAuth().session?.active_role ?? "EMPLOYEE";
  const mark = useMarkRead();
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = q.data?.pages[0]?.unread_count ?? 0;

  return (
    <div>
      <PageHeader
        back
        title="Notification"
        subtitle={unread ? `${unread} unread` : "You're all caught up"}
        actions={
          unread > 0 && (
            <Button
              variant="secondary"
              className="h-9 rounded-lg px-3 text-xs"
              disabled={mark.isPending}
              onClick={() => mark.mutate(undefined, { onSuccess: (r) => toast.success(r.message), onError: (e) => toast.error(errorMessage(e)) })}
            >
              <CheckCheck /> <span className="hidden sm:inline">Mark all read</span>
            </Button>
          )
        }
      />

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.isLoading && <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>}
      {q.data && items.length === 0 && <EmptyState title="No notifications" description="Approvals and updates will appear here." icon={<BellRing className="size-6" />} />}

      <div className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-card/60">
        {items.map((n, i) => {
          const Icon = iconFor(n);
          const href = route(n, role);
          return (
            <motion.button
              key={n.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 10) * 0.03 }}
              onClick={() => {
                if (!n.is_read) mark.mutate(n.id);
                if (href) router.push(href);
              }}
              className={cn("flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.03] sm:px-5", !n.is_read && "bg-primary/[0.06]")}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br text-white shadow-md sm:size-10", toneFor(n.status))}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-3">
                  <span className={cn("truncate text-[13px] font-semibold sm:text-sm", n.is_read && "text-foreground/70")}>{n.title}</span>
                  <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">{fromNow(n.created_at)}</span>
                </span>
                <span className={cn("mt-0.5 line-clamp-2 block text-xs", n.is_read ? "text-muted-foreground" : "text-foreground/85")}>{n.body}</span>
              </span>
              <span className="flex flex-col items-center gap-2 self-center">
                {!n.is_read && <span className="size-2 rounded-full bg-primary shadow-[0_0_10px] shadow-primary" />}
                {href && <ChevronRight className="size-4 text-muted-foreground" />}
              </span>
            </motion.button>
          );
        })}
      </div>

      {q.hasNextPage && (
        <div className="mt-5 flex justify-center">
          <Button variant="secondary" className="h-9 rounded-lg px-5 text-xs" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            {q.isFetchingNextPage && <Loader2 className="animate-spin" />} Load more
          </Button>
        </div>
      )}
    </div>
  );
}
