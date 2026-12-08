"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { LogOut } from "lucide-react";
import { isActive, navFor } from "./nav";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { useAuth } from "@/lib/auth";
import { homeFor, ROLE_LABEL } from "@/lib/roles";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { SidebarRoleSwitcher } from "./role-switcher";

export function Sidebar() {
  const pathname = usePathname();
  const { session, logout } = useAuth();
  const role = session?.active_role ?? "EMPLOYEE";
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar/80 px-3 py-4 backdrop-blur-xl lg:flex">
      <Link href={homeFor(session)} className="mb-6 flex h-10 items-center px-2">
        <Logo subtitle={role === "EMPLOYEE" ? "Employee Portal" : ROLE_LABEL[role]} />
      </Link>
      <SidebarRoleSwitcher />
      <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground/70 uppercase">Menu</p>
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Primary">
        {navFor(role).map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors",
                active ? "text-white" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-pill"
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-primary to-violet-500 shadow-md shadow-primary/25"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              )}
              {!active && (
                <span className="absolute inset-0 rounded-lg bg-white/0 transition-colors group-hover:bg-white/[0.04]" />
              )}
              <Icon className="relative size-4" />
              <span className="relative">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <LogoutDialog onConfirm={() => logout()}>
        <span className="flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
          <LogOut className="size-4" /> Log out
        </span>
      </LogoutDialog>
    </aside>
  );
}
