"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { isActive, navFor, type NavItem } from "./nav";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useRequests } from "@/lib/api/hooks";

/** Pending requests of the current month: the badge on the dock's Requests item. */
export function usePendingRequestCount() {
  const now = new Date();
  const { data } = useRequests(now.getFullYear(), now.getMonth() + 1);
  if (!data) return 0;
  return [...data.attendance, ...data.delete_punch, ...data.remote, ...data.advance_salary].filter((r) => r.status === "PENDING").length;
}

function RequestsBadge() {
  const count = usePendingRequestCount();
  if (!count) return null;
  return (
    <span className="absolute top-1.5 left-11 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-pink-400 px-1 text-[10px] leading-none font-bold text-white shadow-[0_0_0_2px_rgb(24_20_34)]">
      {count > 9 ? "9+" : count}
    </span>
  );
}

function DockItem({ item, active, showBadge }: { item: NavItem; active: boolean; showBadge: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-[62px] min-w-0 flex-1 flex-col items-center justify-center gap-[5px] rounded-[20px] transition-transform active:scale-95 sm:w-[76px] sm:flex-none",
        item.phoneHidden && "max-sm:hidden",
      )}
    >
      {active && (
        <motion.span
          layoutId="dock-pill"
          className="absolute inset-0 rounded-[20px] border border-white/10 bg-[radial-gradient(120%_100%_at_50%_0%,rgb(139_92_246/0.55),rgb(91_33_182/0.35))] shadow-[0_8px_24px_-6px_rgb(124_58_237/0.6)]"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      <Icon strokeWidth={1.75} className={cn("relative size-[21px] transition-colors", active ? "text-white" : "text-white/60")} />
      <span className={cn("relative max-w-full truncate px-0.5 text-[11px] leading-[14px] font-medium transition-colors", active ? "text-white" : "text-white/55")}>
        {item.phoneLabel ? (
          <>
            <span className="sm:hidden">{item.phoneLabel}</span>
            <span className="max-sm:hidden">{item.label}</span>
          </>
        ) : (
          item.label
        )}
      </span>
      {showBadge && <RequestsBadge />}
    </Link>
  );
}

/** Floating dock centred at the bottom of every screen (Figma "Navigation": 9px padding, 76×62 items, 6px gap). */
export function BottomNav() {
  const pathname = usePathname();
  const { session } = useAuth();
  const role = session?.active_role ?? "EMPLOYEE";
  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2 pb-[max(env(safe-area-inset-bottom),1.5rem)] print:hidden"
      aria-label="Primary"
    >
      <div className="dock pointer-events-auto flex w-full max-w-max items-center gap-1.5 rounded-[28px] p-[9px] max-sm:max-w-md max-sm:gap-0.5 max-sm:p-1.5">
        {navFor(role).map((item) => (
          <DockItem key={item.href} item={item} active={isActive(pathname, item)} showBadge={item.badge === "requests" && role === "EMPLOYEE"} />
        ))}
      </div>
    </nav>
  );
}
