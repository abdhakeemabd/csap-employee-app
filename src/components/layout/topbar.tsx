"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck, UserRound } from "lucide-react";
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

export function Topbar() {
  const { session, logout } = useAuth();
  const router = useRouter();
  const { data: profile } = useProfile();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const name = profile?.full_name ?? session?.session_data.employee_name ?? session?.session_data.name;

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
                <span className="block text-[11px] text-muted-foreground">ID: {profile?.employee_id ?? "—"}</span>
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <span className="block truncate text-sm font-medium text-foreground">{name}</span>
                  <span className="block truncate text-xs">{profile?.job_title || session?.session_data.branch_name}</span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push("/profile")}><UserRound /> My profile</DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/profile/security")}><ShieldCheck /> Security</DropdownMenuItem>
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
