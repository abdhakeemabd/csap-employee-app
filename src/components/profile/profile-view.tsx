"use client";

import { useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  BadgeCheck, Briefcase, Building2, Cake, Camera, Clock, IdCard, Landmark, LayoutGrid, Layers, Loader2, LogOut,
  Mail, MapPin, Phone, Trash2, UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAttendanceLog, useHome, useProfile, useUpdateAvatar } from "@/lib/api/hooks";
import type { MyProfile } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { UserAvatar } from "@/components/shared/user-avatar";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAttendanceWidget } from "@/components/layout/attendance-widget";
import { SettingsTab } from "./settings-tab";
import { CardHead, FieldTile, IconChip, Toggle, type ChipTone } from "./ui";

const TABS = [
  { id: "personal", label: "Personal" },
  { id: "employment", label: "Employment" },
  { id: "bank", label: "Bank & statutory" },
  { id: "settings", label: "Settings" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** "MONTHLY_SALARIED" → "Monthly salaried" */
const humanize = (v?: string | null) => {
  if (!v) return null;
  const s = v.replace(/_+/g, " ").trim().toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export function ProfileView() {
  const q = useProfile();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: TabId = TABS.some((t) => t.id === raw) ? (raw as TabId) : "personal";
  const setTab = (id: TabId) => {
    const next = new URLSearchParams(params.toString());
    if (id === "personal") next.delete("tab");
    else next.set("tab", id);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <div>
      <PageHeader title="Profile" />
      {q.isError && <div className="mb-5"><ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} /></div>}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ProfileCard p={q.data} loading={q.isLoading} />

        <div className="min-w-0">
          <div role="tablist" aria-label="Profile sections" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-white/[0.08] bg-white/[0.04] p-[5px] [scrollbar-width:none]">
            {TABS.map((t) => {
              const active = t.id === tab;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`profile-${t.id}`}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "relative h-10 shrink-0 rounded-full px-[18px] text-sm leading-[18px] font-medium whitespace-nowrap transition-colors",
                    active ? "text-white" : "text-white/60 hover:text-white",
                  )}
                >
                  {active && <motion.span layoutId="profile-tab" className="btn-violet absolute inset-0 rounded-full" transition={{ type: "spring", bounce: 0.18, duration: 0.45 }} />}
                  <span className="relative">{t.label}</span>
                </button>
              );
            })}
          </div>

          <motion.div
            key={tab}
            id={`profile-${tab}`}
            role="tabpanel"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-5"
          >
            {tab === "personal" && <PersonalTab p={q.data} loading={q.isLoading} />}
            {tab === "employment" && <EmploymentTab p={q.data} loading={q.isLoading} />}
            {tab === "bank" && <BankTab />}
            {tab === "settings" && <SettingsTab />}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Left card                                                           */
/* ------------------------------------------------------------------ */

function ProfileCard({ p, loading }: { p?: MyProfile; loading: boolean }) {
  const { session, logout } = useAuth();
  const home = useHome();
  const avatar = useUpdateAvatar();
  const fileRef = useRef<HTMLInputElement>(null);
  const [widgetOn, setWidgetOn] = useAttendanceWidget();
  const name = p?.full_name ?? session?.session_data.employee_name;
  const h = home.data;
  const presence = !h
    ? null
    : h.is_currently_in
      ? h.is_remote_today
        ? { label: "Remote", cls: "bg-blue-400/12 text-blue-300", dot: "bg-blue-300" }
        : { label: "In office", cls: "bg-teal-400/12 text-teal-300", dot: "bg-teal-300" }
      : { label: h.latest_punch ? "Checked out" : "Not checked in", cls: "bg-white/[0.07] text-white/60", dot: "bg-white/40" };

  return (
    <Surface className="overflow-hidden">
      {/* Banner */}
      <div aria-hidden className="relative h-[120px] overflow-hidden bg-[linear-gradient(135deg,#7c3aed_0%,#8b5cf6_45%,#a78bfa_100%)]">
        <div className="absolute -top-20 left-[138px] size-[220px] rounded-full bg-fuchsia-300/45 blur-3xl" />
        <div className="absolute top-2.5 -left-10 size-[220px] rounded-full bg-violet-900/55 blur-3xl" />
      </div>

      <div className="-mt-12 flex flex-col gap-[18px] px-6 pb-6">
        {/* Avatar + presence */}
        <div className="flex items-end justify-between gap-2">
          <div className="relative">
            <UserAvatar
              name={name}
              src={p?.profile_picture}
              className="size-24 rounded-[26px] text-[32px] ring-4 ring-[#131217] after:rounded-[26px] *:rounded-[26px] *:text-[32px] *:font-bold *:text-violet-800"
            />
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
              className="absolute -right-1.5 -bottom-1.5 grid size-8 place-items-center rounded-full bg-white text-violet-700 shadow-lg ring-4 ring-[#131217] transition-transform hover:scale-110"
            >
              {avatar.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
            </button>
            {p?.profile_picture && (
              <ConfirmDialog
                title="Remove profile photo?"
                description="Your photo will be replaced with your initials. You can upload a new one any time."
                confirmLabel="Remove"
                destructive
                icon={<Trash2 />}
                triggerClassName="absolute -top-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-[#131217] text-red-300 ring-1 ring-white/10 hover:text-red-200"
                onConfirm={() =>
                  avatar.mutateAsync(null).then(
                    () => { toast.success("Profile picture removed."); },
                    (err) => { toast.error(errorMessage(err)); throw err; },
                  )
                }
              >
                <Trash2 className="size-3.5" aria-label="Remove profile photo" />
              </ConfirmDialog>
            )}
          </div>
          {presence && (
            <span className={cn("mb-0 inline-flex h-[30px] items-center gap-2 rounded-full px-3 text-xs leading-[15px] font-medium", presence.cls)}>
              <span className={cn("size-[7px] rounded-full", presence.dot)} />
              {presence.label}
            </span>
          )}
        </div>

        {/* Name */}
        <div className="min-w-0">
          {loading ? <Skeleton className="h-8 w-44" /> : <h2 className="truncate text-[26px] leading-[33px] font-semibold tracking-[-0.01em]">{name ?? "—"}</h2>}
          {loading ? (
            <Skeleton className="mt-1 h-4 w-52" />
          ) : (
            <p className="mt-1 truncate text-sm leading-[18px] text-white/55">{[p?.job_title, p?.department].filter(Boolean).join(" · ") || "—"}</p>
          )}
        </div>

        {/* Contact */}
        <div className="grid grid-cols-2 gap-2.5">
          <ContactLink href={p?.email ? `mailto:${p.email}` : undefined} icon={Mail} label="Email" />
          <ContactLink href={p?.phone_number ? `tel:${p.phone_number.replace(/[^\d+]/g, "")}` : undefined} icon={Phone} label="Call" />
        </div>

        <div className="h-px bg-white/[0.08]" />

        {/* Branch + employee ID (no joining date in the API, so no tenure) */}
        <div className="grid grid-cols-1 gap-2.5">
          <div className="min-w-0 rounded-2xl border border-violet-400/15 bg-violet-400/[0.08] p-3.5">
            <p className="text-xs leading-[15px] text-white/55">Branch</p>
            <p
              className="mt-1 truncate text-[16px] leading-[26px] font-semibold text-violet-200"
              title={p?.branch_name}
            >
              {p?.branch_name || "—"}
            </p>
          </div>

          <div className="min-w-0 rounded-2xl border border-teal-400/15 bg-teal-400/[0.08] p-3.5">
            <p className="text-xs leading-[15px] text-white/55">Employee ID</p>
            <p
              className="mt-1 truncate text-[21px] leading-[26px] font-semibold text-teal-300 tabular"
              title={p?.employee_id}
            >
              {p?.employee_id?.replace(/^[A-Za-z]+[-\s]*/, "") || "—"}
            </p>
          </div>
        </div>

        {/* Attendance widget toggle */}
        <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.05] py-[15px] pr-[15px] pl-[15px]">
          <IconChip icon={LayoutGrid} tone="violet" className="size-10" />
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-[18px] font-semibold">Attendance widget</p>
            <p className="mt-0.5 text-xs leading-[15px] text-white/50">Floating timer on every page</p>
          </div>
          <Toggle checked={widgetOn} onChange={setWidgetOn} label="Toggle attendance widget" />
        </div>

        <LogoutDialog onConfirm={() => logout()}>
          <span className="flex h-[46px] w-full items-center justify-center gap-2 rounded-full border border-red-400/25 bg-red-500/10 text-sm leading-[18px] font-semibold text-red-300 transition-colors hover:bg-red-500/20">
            <LogOut className="size-[15px]" /> Sign out
          </span>
        </LogoutDialog>
      </div>
    </Surface>
  );
}

function ContactLink({ href, icon: Icon, label }: { href?: string; icon: typeof Mail; label: string }) {
  const cls = "flex h-11 items-center justify-center gap-2 rounded-[14px] border border-white/[0.08] bg-white/[0.035] text-[13px] leading-[17px] font-semibold transition-colors";
  if (!href) {
    return <span aria-disabled className={cn(cls, "text-white/35")}><Icon className="size-[15px]" />{label}</span>;
  }
  return <a href={href} className={cn(cls, "hover:bg-white/[0.07]")}><Icon className="size-[15px]" />{label}</a>;
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

type Field = { icon: typeof Mail; tone: ChipTone; label: string; value?: string | null };

function FieldGrid({ fields, loading }: { fields: Field[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[76px] rounded-2xl" />)}
      </div>
    );
  }
  const shown = fields.filter((f) => f.value);
  if (!shown.length) return <EmptyState title="No details yet" description="Contact your HR or branch admin to update them." className="py-8" />;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {shown.map((f) => <FieldTile key={f.label} icon={f.icon} tone={f.tone} label={f.label} value={<span title={f.value ?? undefined}>{f.value}</span>} />)}
    </div>
  );
}

function PersonalTab({ p, loading }: { p?: MyProfile; loading: boolean }) {
  const dob = p?.date_of_birth ? fmtDate(p.date_of_birth, "d MMMM yyyy") : null;
  const fields: Field[] = [
    { icon: Mail, tone: "violet", label: "Email", value: p?.email },
    { icon: Phone, tone: "teal", label: "Phone", value: p?.phone_number },
    { icon: Cake, tone: "pink", label: "Date of birth", value: dob },
    { icon: UserRound, tone: "teal", label: "Gender", value: humanize(p?.gender) },
  ];
  return (
    <Surface className="p-7">
      <CardHead title="Personal" subtitle="Contact details and personal information" />
      <FieldGrid fields={fields} loading={loading} />
      <p className="mt-4 text-xs text-white/45">To change these details, contact your HR or branch admin.</p>
    </Surface>
  );
}

function EmploymentTab({ p, loading }: { p?: MyProfile; loading: boolean }) {
  const home = useHome();
  const today = new Date();
  const log = useAttendanceLog(today.getMonth() + 1, today.getFullYear());
  const s = home.data?.shift;
  const t = log.data?.today;
  const shift = s?.start && s?.end
    ? [s.name, `${fmtTime12(s.start)} – ${fmtTime12(s.end)}`].filter(Boolean).join(" · ")
    : t?.shift_display || (t?.shift_name && t?.shift_start && t?.shift_end ? `${t.shift_name} · ${t.shift_start} – ${t.shift_end}` : t?.shift_name) || null;

  const fields: Field[] = [
    { icon: IdCard, tone: "violet", label: "Employee ID", value: p?.employee_id },
    { icon: Briefcase, tone: "pink", label: "Designation", value: p?.job_title },
    { icon: Layers, tone: "amber", label: "Department", value: p?.department },
    { icon: Building2, tone: "violet", label: "Company", value: p?.company_name },
    { icon: MapPin, tone: "teal", label: "Branch", value: p?.branch_name },
    { icon: BadgeCheck, tone: "pink", label: "Wage type", value: humanize(p?.wage_type) },
    { icon: Clock, tone: "amber", label: "Shift", value: shift },
  ];
  return (
    <Surface className="p-7">
      <CardHead title="Employment" subtitle="Role, reporting and work schedule" />
      <FieldGrid fields={fields} loading={loading} />
    </Surface>
  );
}

/** "09:00" → "9:00 AM" */
function fmtTime12(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function BankTab() {
  return (
    <Surface className="p-7">
      <CardHead title="Bank & statutory" subtitle="Salary account and statutory identifiers" />
      <EmptyState
        icon={<Landmark className="size-6" />}
        title="Not available in the app yet"
        description="Your bank account, IFSC, UAN and PAN are kept by HR. Contact your HR or branch admin to view or update them."
        className="py-8"
      />
    </Surface>
  );
}
