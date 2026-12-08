"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellOff, CheckCheck, ChevronRight, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useMarkRead, useNotifications } from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth";
import { iconFor, route, toneFor } from "@/components/notifications/notifications-view";
import { fromNow } from "@/lib/format";
import { cn } from "@/lib/utils";

const bellCls =
  "relative grid size-9 place-items-center rounded-xl border border-white/[0.06] bg-card transition-colors hover:bg-accent active:scale-95 data-popup-open:border-primary/50 data-popup-open:bg-accent";

function Badge({ unread }: { unread: number }) {
  return (
    <AnimatePresence>
      {unread > 0 && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
          className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white ring-2 ring-background"
        >
          {unread > 99 ? "99+" : unread}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Phones: the bell opens the notifications page. Desktop: a dropdown with the latest items. */
export function NotificationBell() {
  const router = useRouter();
  const q = useNotifications();
  const role = useAuth().session?.active_role ?? "EMPLOYEE";
  const mark = useMarkRead();
  const [open, setOpen] = useState(false);
  const unread = q.data?.pages[0]?.unread_count ?? 0;
  const items = (q.data?.pages[0]?.items ?? []).slice(0, 6);
  const label = `Notifications${unread ? `, ${unread} unread` : ""}`;

  return (
    <>
      <Link href="/notifications" aria-label={label} className={cn(bellCls, "lg:hidden")}>
        <Bell className="size-4" />
        <Badge unread={unread} />
      </Link>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger aria-label={label} className={cn(bellCls, "hidden lg:grid")}>
          <Bell className="size-4" />
          <Badge unread={unread} />
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={10} className="w-[22rem] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-popover p-0 shadow-2xl shadow-black/60">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
            <div>
              <p className="text-sm font-semibold">Notifications</p>
              <p className="text-[11px] text-muted-foreground">{unread ? `${unread} unread` : "You're all caught up"}</p>
            </div>
            {unread > 0 && (
              <button
                type="button"
                disabled={mark.isPending}
                onClick={() => mark.mutate(undefined)}
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-violet-300 transition-colors hover:bg-white/[0.06] disabled:opacity-50"
              >
                {mark.isPending ? <Loader2 className="size-3 animate-spin" /> : <CheckCheck className="size-3.5" />} Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[22rem] overflow-y-auto">
            {q.isLoading && (
              <div className="space-y-2 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
            )}
            {q.data && items.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-violet-300"><BellOff className="size-4" /></span>
                <p className="text-[13px] font-medium">No notifications yet</p>
                <p className="text-[11px] text-muted-foreground">Approvals and updates will appear here.</p>
              </div>
            )}
            {items.map((n) => {
              const Icon = iconFor(n);
              const href = route(n, role);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.is_read) mark.mutate(n.id);
                    setOpen(false);
                    router.push(href ?? "/notifications");
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 border-b border-white/[0.04] px-4 py-3 text-left transition-colors last:border-0 hover:bg-white/[0.04]",
                    !n.is_read && "bg-primary/[0.06]",
                  )}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br text-white", toneFor(n.status))}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className={cn("truncate text-[13px] font-semibold", n.is_read && "text-foreground/70")}>{n.title}</span>
                      <span className="shrink-0 pt-px text-[10px] text-muted-foreground">{fromNow(n.created_at)}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                  </span>
                  {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary shadow-[0_0_8px] shadow-primary" />}
                </button>
              );
            })}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1 border-t border-white/[0.06] py-2.5 text-xs font-medium text-violet-300 transition-colors hover:bg-white/[0.04] hover:text-white"
          >
            View all notifications <ChevronRight className="size-3.5" />
          </Link>
        </PopoverContent>
      </Popover>
    </>
  );
}
