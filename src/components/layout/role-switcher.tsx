"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Briefcase, Building2, Check, ChevronDown, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth, type ManagedBranch } from "@/lib/auth";
import { errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** Shared switching logic: which view is active, which branch, and a busy flag while the ERP answers. */
function useRoleSwitch() {
  const { session, switchRole, managedBranches } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const role = session?.active_role ?? "EMPLOYEE";
  const activeId = role === "BRANCH" ? session?.active_branch?.id : undefined;

  const go = async (key: string, target: "EMPLOYEE" | "BRANCH", branch?: ManagedBranch) => {
    if (busy) return;
    if (target === role && (target === "EMPLOYEE" || branch?.id === activeId)) return;
    setBusy(key);
    try {
      await switchRole(target, branch?.switchId ?? undefined);
      toast.success(target === "BRANCH" ? `Managing ${branch?.name ?? "your branch"}.` : "Switched to your employee view.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  /** Default branch when entering the manager view: the home branch, else the first assigned one. */
  const firstBranch = managedBranches.find((b) => b.is_home_branch) ?? managedBranches[0];
  return { visible: !!session?.can_switch_account, role, activeId, branches: managedBranches, firstBranch, busy, go };
}

/** Desktop sidebar: Employee | Manager toggle, then the branch list while managing. */
export function SidebarRoleSwitcher() {
  const s = useRoleSwitch();
  if (!s.visible) return null;
  const manager = s.role === "BRANCH";
  return (
    <div className="mb-5 space-y-2 px-1">
      <p className="px-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground/70 uppercase">View as</p>
      <div role="tablist" aria-label="Switch view" className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-background/60 p-1">
        {([
          { key: "EMPLOYEE", label: "Employee", icon: UserRound, on: !manager, run: () => s.go("emp", "EMPLOYEE") },
          { key: "BRANCH", label: "Manager", icon: Briefcase, on: manager, run: () => s.go("mgr", "BRANCH", s.firstBranch) },
        ] as const).map((o) => (
          <button
            key={o.key}
            type="button"
            role="tab"
            aria-selected={o.on}
            disabled={!!s.busy}
            onClick={o.run}
            className={cn(
              "relative flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors disabled:cursor-wait",
              o.on ? "text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.on && <motion.span layoutId="role-pill" className="absolute inset-0 rounded-lg bg-primary shadow-md shadow-primary/30" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative flex items-center gap-1.5">
              {s.busy === (o.key === "EMPLOYEE" ? "emp" : "mgr") ? <Loader2 className="size-3.5 animate-spin" /> : <o.icon className="size-3.5" />}
              {o.label}
            </span>
          </button>
        ))}
      </div>
      {manager && s.branches.length > 1 && (
        <div className="space-y-0.5">
          {s.branches.map((b) => {
            const on = b.id === s.activeId;
            const key = `b-${b.id}`;
            return (
              <button
                key={b.id}
                type="button"
                disabled={!!s.busy}
                onClick={() => s.go(key, "BRANCH", b)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors disabled:cursor-wait",
                  on ? "bg-primary/12 font-semibold text-foreground" : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
                )}
              >
                {s.busy === key ? <Loader2 className="size-3.5 shrink-0 animate-spin" /> : <Building2 className="size-3.5 shrink-0" />}
                <span className="min-w-0 flex-1 truncate">{b.name}</span>
                {b.is_home_branch && <span className="text-[10px] text-muted-foreground/80">Home</span>}
                {on && <Check className="size-3.5 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Top bar chip (phones and tablets, where the sidebar is hidden). */
export function RoleChip({ className }: { className?: string }) {
  const s = useRoleSwitch();
  if (!s.visible) return null;
  const manager = s.role === "BRANCH";
  const activeName = s.branches.find((b) => b.id === s.activeId)?.name;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={!!s.busy}
        className={cn(
          "flex h-8 max-w-36 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold outline-none transition-colors",
          manager ? "border-primary/40 bg-primary/15 text-violet-200" : "border-white/10 bg-white/[0.04] text-muted-foreground hover:text-foreground",
          className,
        )}
        aria-label="Switch view"
      >
        {s.busy ? <Loader2 className="size-3.5 shrink-0 animate-spin" /> : manager ? <Briefcase className="size-3.5 shrink-0" /> : <UserRound className="size-3.5 shrink-0" />}
        <span className="truncate">{manager ? activeName ?? "Manager" : "Employee"}</span>
        <ChevronDown className="size-3 shrink-0 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-xl">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-[11px]">View as</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => s.go("emp", "EMPLOYEE")}>
            <UserRound /> <span className="flex-1">Employee</span>
            {!manager && <Check className="text-primary" />}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-[11px]">Manage branch</DropdownMenuLabel>
          {s.branches.map((b) => (
            <DropdownMenuItem key={b.id} onClick={() => s.go(`b-${b.id}`, "BRANCH", b)}>
              <Building2 /> <span className="min-w-0 flex-1 truncate">{b.name}</span>
              {b.is_home_branch && <span className="text-[10px] text-muted-foreground">Home</span>}
              {manager && b.id === s.activeId && <Check className="text-primary" />}
            </DropdownMenuItem>
          ))}
          {!s.branches.length && (
            <DropdownMenuItem onClick={() => s.go("mgr", "BRANCH")}>
              <Briefcase /> Manager view
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
