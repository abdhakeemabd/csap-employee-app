"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Building2, Check, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { NotificationBell } from "./notification-bell";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/api/hooks";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Logo } from "@/components/shared/logo";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { greeting } from "@/lib/format";
import { errorMessage } from "@/lib/api/client";
import { ROLE_LABEL } from "@/lib/roles";

export function Topbar() {
  const { session, logout, switchRole } = useAuth();
  const router = useRouter();
  const { data: profile } = useProfile();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const role = session?.active_role ?? "EMPLOYEE";
  const name =
    profile?.full_name ?? session?.session_data.employee_name ?? session?.company_details?.company_name ?? session?.session_data.name;
  const branches = session?.assigned_branches ?? [];
  const profileHref = role === "BRANCH" ? "/manager/profile" : role === "COMPANY" ? "/admin/profile" : "/profile";
  const subtitle = role === "EMPLOYEE" ? profile?.job_title || session?.session_data.branch_name : `${ROLE_LABEL[role]}${session?.active_branch ? ` · ${session.active_branch.name}` : ""}`;
  const go = (r: "EMPLOYEE" | "BRANCH", branchId?: number) =>
    switchRole(r, branchId).then(
      () => toast.success(r === "BRANCH" ? "Switched to the manager view." : "Switched to your employee view."),
      (e) => toast.error(errorMessage(e)),
    );

  return (
    <header className="sticky top-0 z-30 w-full border-b border-white/[0.05] bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center gap-3 px-4 sm:px-6 lg:h-16 lg:px-8 2xl:max-w-[1480px] 2xl:px-10">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5 lg:hidden">
          <Logo compact />
          <span className="min-w-0 leading-tight">
            <span className="block text-[11px] text-muted-foreground">{greeting()}</span>
            <span className="block truncate text-[13px] font-semibold">{name?.split(" ")[0] ?? ""}</span>
          </span>
        </Link>
        <div className="hidden min-w-0 flex-1 lg:block">
          <p className="text-xs text-muted-foreground">{greeting()},</p>
          <p className="truncate text-[15px] font-semibold">{name}</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <NotificationBell />
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-xl p-0.5 outline-none transition-colors hover:bg-white/[0.04] lg:pr-2.5">
              <UserAvatar name={name} src={profile?.profile_picture} className="size-8 ring-offset-1" />
              <span className="hidden text-left lg:block">
                <span className="block max-w-36 truncate text-[13px] font-medium">{name}</span>
                <span className="block max-w-36 truncate text-[11px] text-muted-foreground">{role === "EMPLOYEE" ? `ID: ${profile?.employee_id ?? "—"}` : ROLE_LABEL[role]}</span>
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <span className="block truncate text-sm font-medium text-foreground">{name}</span>
                  <span className="block truncate text-xs">{subtitle}</span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push(profileHref)}><UserRound /> My profile</DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/profile/security")}><ShieldCheck /> Security</DropdownMenuItem>
              {session?.can_switch_account && (
                <>
                  <DropdownMenuSeparator />
                  {role === "BRANCH" ? (
                    <>
                      {branches.length > 1 && (
                        <DropdownMenuGroup>
                          <DropdownMenuLabel className="text-[11px]">Manage branch</DropdownMenuLabel>
                          {branches.map((b) => (
                            <DropdownMenuItem key={b.id} disabled={b.id === session.active_branch?.id} onClick={() => go("BRANCH", b.id)}>
                              <Building2 /> <span className="flex-1 truncate">{b.name}</span>
                              {b.id === session.active_branch?.id && <Check className="text-primary" />}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuGroup>
                      )}
                      <DropdownMenuItem onClick={() => go("EMPLOYEE")}><ArrowLeftRight /> Switch to employee view</DropdownMenuItem>
                    </>
                  ) : (
                    <DropdownMenuItem onClick={() => go("BRANCH", session.active_branch?.id ?? branches[0]?.id)}>
                      <ArrowLeftRight /> Switch to manager view
                    </DropdownMenuItem>
                  )}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmLogout(true)}><LogOut /> Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <LogoutDialog open={confirmLogout} onOpenChange={setConfirmLogout} onConfirm={() => logout()} />
        </div>
      </div>
    </header>
  );
}
