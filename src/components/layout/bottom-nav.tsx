"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { isActive, navFor } from "./nav";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

export function BottomNav() {
  const pathname = usePathname();
  const { session } = useAuth();
  const items = navFor(session?.active_role).filter((n) => n.mobile);
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.625rem)] lg:hidden"
      aria-label="Primary"
    >
      <div className="glass mx-auto flex max-w-sm items-center justify-between rounded-2xl border border-white/10 p-1 shadow-2xl shadow-black/60">
        {items.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition-transform active:scale-95"
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  className="absolute inset-0 rounded-xl bg-primary shadow-md shadow-primary/40"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <Icon className={cn("relative size-[18px] transition-colors", active ? "text-white" : "text-muted-foreground")} />
              <span className={cn("relative transition-colors", active ? "text-white" : "text-muted-foreground")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
