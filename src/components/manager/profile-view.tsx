"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeftRight, Bell, Building2, Cake, ChevronRight, Droplets, Flag, Heart, LogOut, Mail, MapPin, Phone, ShieldCheck,
  UserRound, BadgeCheck, CalendarDays, Clock3,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { UserAvatar } from "@/components/shared/user-avatar";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { useManagerProfile } from "@/lib/api/manager-hooks";
import { errorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";

export function ManagerProfileView() {
  const { session, logout, switchRole } = useAuth();
  const q = useManagerProfile();
  const p = q.data;
  const rows = p
    ? [
        { icon: Mail, label: "Email", value: p.email },
        { icon: Phone, label: "Phone", value: p.contact_number },
        { icon: Cake, label: "Date of birth", value: p.date_of_birth },
        { icon: UserRound, label: "Gender", value: p.gender },
        { icon: CalendarDays, label: "Joined", value: p.date_of_joining },
        { icon: BadgeCheck, label: "Employment", value: p.employment_type },
        { icon: Clock3, label: "Shift", value: p.shift },
        { icon: Building2, label: "Home branch", value: p.branch_name },
        { icon: Droplets, label: "Blood group", value: p.blood_group },
        { icon: Heart, label: "Marital status", value: p.marital_status },
        { icon: Flag, label: "Nationality", value: p.nationality },
        { icon: MapPin, label: "Address", value: p.address },
      ]
    : [];

  return (
    <div>
      <PageHeader title="Profile" />
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative mb-5 overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-primary/20 sm:p-6">
        <div className="absolute -right-16 -bottom-24 size-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <UserAvatar name={p?.employee_name ?? session?.session_data.employee_name} src={p?.profile_picture} className="size-20 text-xl ring-4 ring-white/25 ring-offset-0" />
          <div className="min-w-0 flex-1">
            {q.isLoading ? <Skeleton className="h-7 w-44 bg-white/20" /> : <p className="truncate text-xl font-bold sm:text-2xl">{p?.employee_name}</p>}
            <p className="mt-1 text-white/80">ID: {p?.employee_id ?? "—"}</p>
            <p className="text-xs text-white/70 sm:text-[13px]">{p?.subtitle ?? `Branch Manager · ${session?.active_branch?.name ?? ""}`}</p>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-2.5 text-[15px] font-semibold">Personal Information</h2>
          <Surface className="p-2">
            {q.isLoading && <div className="space-y-2 p-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 rounded-xl" />)}</div>}
            <Stagger className="grid sm:grid-cols-2">
              {rows.map((f) => (
                <StaggerItem key={f.label} className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-violet-300"><f.icon className="size-3.5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground">{f.label}</span>
                    <span className="block text-[13px] leading-snug font-medium [overflow-wrap:anywhere]">{f.value || "—"}</span>
                  </span>
                </StaggerItem>
              ))}
            </Stagger>
          </Surface>
        </section>

        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold">Account</h2>
          <Surface className="divide-y divide-white/[0.05]">
            <MenuLink href="/profile/security" icon={ShieldCheck} title="Security" subtitle="Password & signed-in devices" />
            <MenuLink href="/notifications" icon={Bell} title="Notifications" subtitle="Alerts & reminders" />
            {session?.can_switch_account && (
              <ConfirmDialog
                title="Switch to your employee view?"
                description="You'll see your own attendance, leave and salary. You can switch back any time from the menu."
                confirmLabel="Switch"
                icon={<ArrowLeftRight />}
                onConfirm={() => switchRole("EMPLOYEE").catch((e) => { toast.error(errorMessage(e)); throw e; })}
              >
                <MenuRow icon={ArrowLeftRight} title="Switch to employee view" subtitle="Your own attendance, leave & salary" />
              </ConfirmDialog>
            )}
          </Surface>
          <LogoutDialog onConfirm={() => logout()}>
            <span className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 py-2.5 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/20">
              <LogOut className="size-4" /> Logout
            </span>
          </LogoutDialog>
        </section>
      </div>
    </div>
  );
}

function MenuRow({ icon: Icon, title, subtitle }: { icon: typeof Bell; title: string; subtitle: string }) {
  return (
    <span className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]">
      <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-violet-300"><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{subtitle}</span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </span>
  );
}

function MenuLink({ href, ...rest }: { href: string; icon: typeof Bell; title: string; subtitle: string }) {
  return <Link href={href} className="block first:rounded-t-2xl last:rounded-b-2xl"><MenuRow {...rest} /></Link>;
}
