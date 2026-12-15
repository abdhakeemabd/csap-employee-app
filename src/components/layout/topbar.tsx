"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Search, ShieldCheck, UserRound } from "lucide-react";
import { NotificationBell } from "./notification-bell";
import { RoleChip } from "./role-switcher";
import { navFor } from "./nav";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/api/hooks";
import { UserAvatar } from "@/components/shared/user-avatar";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { homeFor, ROLE_LABEL } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { SHELL } from "./shell";


/** "Search ⌘K": jumps to any screen of the current role. */
function SearchBox() {
  const router = useRouter();
  const { session } = useAuth();
  const role = session?.active_role ?? "EMPLOYEE";
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);

  const targets = useMemo(() => {
    return [
      ...navFor(role).map((n) => ({ href: n.href, label: n.label, icon: n.icon })),
      { href: "/notifications", label: "Notifications", icon: Bell },
      ...(role === "EMPLOYEE" ? [{ href: "/profile/security", label: "Security", icon: ShieldCheck }] : []),
    ]
  }, [role]);
  const hits = targets.filter((t) => t.label.toLowerCase().includes(q.trim().toLowerCase()));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    input.current?.blur();
    router.push(href);
  };

  return (
    <div className="relative hidden md:block">
      <label className="flex h-11 w-[280px] items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.035] pr-[11px] pl-[19px] transition-colors focus-within:border-violet-400/50">
        <Search className="size-4 shrink-0 text-white/50" />
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, hits.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
            if (e.key === "Enter" && hits[hi]) go(hits[hi].href);
            if (e.key === "Escape") input.current?.blur();
          }}
          placeholder="Search"
          aria-label="Search"
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-white/50"
        />
        <kbd className="grid h-[19px] w-8 place-items-center rounded-md border border-white/10 bg-white/[0.06] font-sans text-[11px] text-white/55">⌘K</kbd>
      </label>
      {open && hits.length > 0 && (
        <div className="glass absolute top-[52px] right-0 z-50 w-[280px] overflow-hidden rounded-2xl border border-white/10 p-1.5 shadow-2xl shadow-black/60">
          {hits.map((t, i) => (
            <button
              key={t.href}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setHi(i)}
              onClick={() => go(t.href)}
              className={cn("flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium", i === hi ? "bg-white/[0.07] text-white" : "text-white/70")}
            >
              <t.icon className="size-4 text-white/60" /> {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Topbar() {
  const { session, logout } = useAuth();
  const router = useRouter();
  const { data: profile } = useProfile();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const role = session?.active_role ?? "EMPLOYEE";
  const name =
    profile?.full_name ?? session?.session_data.employee_name ?? session?.company_details?.company_name ?? session?.session_data.name;
  const profileHref = role === "BRANCH" ? "/manager/profile" : role === "COMPANY" ? "/admin/profile" : "/profile";
  const subtitle = role === "EMPLOYEE" ? profile?.job_title || session?.session_data.branch_name : `${ROLE_LABEL[role]}${session?.active_branch ? ` · ${session.active_branch.name}` : ""}`;

  return (
    <header className="relative z-30 w-full pt-[max(env(safe-area-inset-top),1rem)] lg:pt-7">
      <div className={cn(SHELL, "flex h-11 items-center gap-2.5")}>
        <Link href={homeFor(session)} className="mr-auto shrink-0" aria-label="CSAPSUITE home">
          <Image src="/brand/logo-white.png" alt="CSAPSUITE" width={194} height={59} priority className="h-6 w-auto" />
        </Link>
        <SearchBox />
        <RoleChip className="h-11 px-4" />
        <NotificationBell />
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-11 items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.035] p-1 pr-1 outline-none transition-colors hover:bg-white/[0.06] sm:pr-[17px]">
            <UserAvatar name={name} src={profile?.profile_picture} className="size-9" />
            <span className="hidden max-w-28 truncate text-sm font-medium sm:block">{name?.split(" ")[0] ?? ""}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-56 rounded-2xl">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <span className="block truncate text-sm font-medium text-foreground">{name}</span>
                <span className="block truncate text-xs">{subtitle}</span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push(profileHref)}><UserRound /> My profile</DropdownMenuItem>
            {role === "EMPLOYEE" && <DropdownMenuItem onClick={() => router.push("/profile?tab=settings")}><ShieldCheck /> Settings</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmLogout(true)}><LogOut /> Log out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <LogoutDialog open={confirmLogout} onOpenChange={setConfirmLogout} onConfirm={() => logout()} />
      </div>
    </header>
  );
}
