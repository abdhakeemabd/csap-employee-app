"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { BellRing, CalendarDays, CheckCheck, ChevronRight, Clock3, Loader2, Trash2, WalletCards, Wifi } from "lucide-react";
import { toast } from "sonner";
import { useMarkRead, useNotifications } from "@/lib/api/hooks";
import type { NotificationItem, Role } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { EmptyState, ErrorState, PageHeader, Surface } from "@/components/shared/page";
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

/** Tinted chip colour (Figma 15% tint, 300-shade icon) for a notification's status. */
export function toneFor(status: string) {
  const s = status.toUpperCase();
  if (s.includes("REJECT") || s.includes("CANCEL")) return "bg-pink-400/15 text-pink-300";
  if (s.includes("APPROV") || s.includes("PAID")) return "bg-teal-400/15 text-teal-300";
  return "bg-violet-400/15 text-violet-300";
}

export function NotificationsView() {
  const router = useRouter();
  const q = useNotifications();
  const role = useAuth().session?.active_role ?? "EMPLOYEE";
  const mark = useMarkRead();
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = q.data?.pages[0]?.unread_count ?? 0;
  const groups = [
    { title: "New", list: items.filter((n) => !n.is_read) },
    { title: "Earlier", list: items.filter((n) => n.is_read) },
  ].filter((g) => g.list.length > 0);

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : "You're all caught up"}
        actions={
          unread > 0 && (
            <Button
              variant="pill"
              size="xl"
              disabled={mark.isPending}
              onClick={() => mark.mutate(undefined, { onSuccess: (r) => toast.success(r.message), onError: (e) => toast.error(errorMessage(e)) })}
            >
              <CheckCheck strokeWidth={1.75} /> Mark all read
            </Button>
          )
        }
      />

      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.isLoading && <Surface className="space-y-2.5 p-6">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[76px] rounded-[20px]" />)}</Surface>}
      {q.data && items.length === 0 && <EmptyState title="No notifications" description="Approvals and updates will appear here." icon={<BellRing className="size-6" />} />}

      {groups.length > 0 && (
        <Surface className="space-y-6 p-5 sm:p-6">
          {groups.map((g) => (
            <section key={g.title} className="space-y-2.5">
              <h2 className="px-0.5 text-[11px] leading-[14px] font-semibold tracking-[0.08em] text-white/40 uppercase">{g.title}</h2>
              {g.list.map((n, i) => {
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
                    className="tile flex min-h-[76px] w-full items-center gap-3.5 p-4 text-left transition-colors hover:bg-white/[0.06]"
                  >
                    <span className={cn("grid size-[42px] shrink-0 place-items-center rounded-xl", toneFor(n.status))}>
                      <Icon className="size-[18px]" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-sm leading-[19px] font-semibold", n.is_read && "text-white/75")}>{n.title}</span>
                        {!n.is_read && <span className="size-1.5 shrink-0 rounded-full bg-pink-400" />}
                      </span>
                      <span className="mt-[3px] line-clamp-2 block text-xs leading-[16px] text-white/50">{n.body}</span>
                    </span>
                    <span className="shrink-0 text-xs text-white/40">{fromNow(n.created_at)}</span>
                    {href && <ChevronRight className="size-4 shrink-0 text-white/40" />}
                  </motion.button>
                );
              })}
            </section>
          ))}
        </Surface>
      )}

      {q.hasNextPage && (
        <div className="mt-5 flex justify-center">
          <Button variant="pill" size="xl" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            {q.isFetchingNextPage && <Loader2 className="animate-spin" />} Load more
          </Button>
        </div>
      )}
    </div>
  );
}
