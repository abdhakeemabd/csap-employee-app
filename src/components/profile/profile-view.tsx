"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Bell, Building2, Camera, ChevronRight, ClipboardList, Loader2, LogOut, Mail, MapPin, Phone, ShieldCheck,
  ShieldQuestion, Trash2, UserRound, Briefcase, Cake, BadgeCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useNotifications, useProfile, useUpdateAvatar } from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth";
import { ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { UserAvatar } from "@/components/shared/user-avatar";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { InstallAppItem } from "@/components/layout/pwa-banners";
import { Skeleton } from "@/components/ui/skeleton";
import { Stagger, StaggerItem } from "@/components/motion";
import { errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export function ProfileView() {
  const { session, logout } = useAuth();
  const q = useProfile();
  const notif = useNotifications();
  const avatar = useUpdateAvatar();
  const fileRef = useRef<HTMLInputElement>(null);
  const p = q.data;
  const unread = notif.data?.pages[0]?.unread_count ?? 0;

  const personal = p
    ? [
        { icon: Mail, label: "Email", value: p.email },
        { icon: Phone, label: "Phone", value: p.phone_number },
        { icon: Cake, label: "Date of birth", value: p.date_of_birth },
        { icon: UserRound, label: "Gender", value: p.gender },
        { icon: Briefcase, label: "Designation", value: p.job_title },
        { icon: ClipboardList, label: "Department", value: p.department },
        { icon: Building2, label: "Company", value: p.company_name },
        { icon: MapPin, label: "Branch", value: p.branch_name },
        { icon: BadgeCheck, label: "Wage type", value: p.wage_type },
      ]
    : [];

  return (
    <div>
      <PageHeader title="Profile" />
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative mb-5 overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-primary/20 sm:p-6">
        <div className="absolute -right-16 -bottom-24 size-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <div className="relative">
            <UserAvatar name={p?.full_name ?? session?.session_data.employee_name} src={p?.profile_picture} className="size-20 text-xl ring-4 ring-white/25 ring-offset-0" />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 5 * 1024 * 1024) return toast.error("Choose an image under 5 MB.");
                avatar.mutate(f, { onSuccess: () => toast.success("Profile picture updated."), onError: (err) => toast.error(errorMessage(err)) });
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={avatar.isPending}
              aria-label="Change profile picture"
              className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full bg-white text-violet-700 shadow-lg transition-transform hover:scale-110"
            >
              {avatar.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
            </button>
          </div>
          <div className="min-w-0 flex-1">
            {q.isLoading ? <Skeleton className="h-7 w-44 bg-white/20" /> : <p className="truncate text-xl font-bold sm:text-2xl">{p?.full_name}</p>}
            <p className="mt-1 text-white/80">ID: {p?.employee_id ?? "—"}</p>
            <p className="text-xs text-white/70 sm:text-[13px]">{[p?.job_title, p?.company_name].filter(Boolean).join(" · ")}</p>
          </div>
          {p?.profile_picture && (
            <ConfirmDialog
              title="Remove profile photo?"
              description="Your photo will be replaced with your initials. You can upload a new one any time."
              confirmLabel="Remove"
              destructive
              icon={<Trash2 />}
              triggerClassName="w-auto shrink-0"
              onConfirm={() =>
                avatar.mutateAsync(null).then(
                  () => { toast.success("Profile picture removed."); },
                  (err) => { toast.error(errorMessage(err)); throw err; },
                )
              }
            >
              <span className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-medium backdrop-blur hover:bg-white/25">
                <Trash2 className="size-3.5" /> Remove photo
              </span>
            </ConfirmDialog>
          )}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-2.5 text-[15px] font-semibold">Personal Information</h2>
          <Surface className="p-2">
            {q.isLoading && <div className="space-y-2 p-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 rounded-xl" />)}</div>}
            <Stagger className="grid sm:grid-cols-2">
              {personal.map((f) => (
                <StaggerItem key={f.label} className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-violet-300"><f.icon className="size-3.5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground">{f.label}</span>
                    <span className={cn("block text-[13px] leading-snug font-medium [overflow-wrap:anywhere]", f.label !== "Email" && "capitalize")}>
                      {f.value ? (f.label === "Email" ? f.value : f.value.replace(/_+/g, " ").trim().toLowerCase()) : "—"}
                    </span>
                  </span>
                </StaggerItem>
              ))}
            </Stagger>
          </Surface>
          <p className="mt-2 text-xs text-muted-foreground">To change these details, contact your HR or branch admin.</p>
        </section>

        <section className="space-y-6">
          <MenuGroup title="Account">
            <MenuItem href="/profile/security" icon={ShieldCheck} title="Security" subtitle="Password & signed-in devices" />
            <MenuItem href="/notifications" icon={Bell} title="Notifications" subtitle="Manage alerts & reminders" badge={unread ? `${unread} New` : undefined} />
            <MenuItem href="/requests" icon={ClipboardList} title="My Requests" subtitle="Attendance, remote & advance requests" />
            <InstallAppItem />
          </MenuGroup>
          {session?.can_switch_account && <ManagerSwitchItem />}
          <MenuGroup title="Support">
            <MenuItem href="/privacy" icon={ShieldQuestion} title="Privacy Policy" subtitle="How we handle your data" />
          </MenuGroup>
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

/** Shown to employees who are also branch managers. */
function ManagerSwitchItem() {
  const { switchRole, managedBranches } = useAuth();
  const [busy, setBusy] = useState(false);
  const home = managedBranches.find((b) => b.is_home_branch) ?? managedBranches[0];
  return (
    <MenuGroup title="Branch manager">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await switchRole("BRANCH", home?.switchId ?? undefined);
            toast.success(`Managing ${home?.name ?? "your branch"}.`);
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
        className="group flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.03] disabled:cursor-wait"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/20 text-violet-200">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Briefcase className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Switch to manager view</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {managedBranches.length > 1 ? `Approvals & team for ${managedBranches.length} branches` : `Approvals & team for ${home?.name ?? "your branch"}`}
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </button>
    </MenuGroup>
  );
}

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-2.5 text-[15px] font-semibold">{title}</h2>
      <Surface className="divide-y divide-white/[0.05] overflow-hidden">{children}</Surface>
    </div>
  );
}

function MenuItem({ href, icon: Icon, title, subtitle, badge }: { href: string; icon: typeof Bell; title: string; subtitle: string; badge?: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-white/[0.03]">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-violet-300 transition-colors group-hover:bg-primary/20"><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{subtitle}</span>
      </span>
      {badge && <span className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-semibold text-white">{badge}</span>}
      <ChevronRight className={cn("size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5")} />
    </Link>
  );
}
