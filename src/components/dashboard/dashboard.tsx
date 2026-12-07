"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CalendarDays, CalendarPlus, ChevronRight, ClipboardList, Clock3, Fingerprint, House, WalletCards, CalendarRange, Wifi,
} from "lucide-react";
import { useFeatures, useHome } from "@/lib/api/hooks";
import { HeroCard } from "./hero";
import { LeaveTimeCard } from "./leave-time";
import { EmptyState, ErrorState, SectionTitle, StatusPill, Surface } from "@/components/shared/page";
import { PunchRow } from "@/components/shared/punch-row";
import { FadeIn, PressCard, Stagger, StaggerItem } from "@/components/motion";
import { DeletePunchDialog, PunchRequestDialog, RemoteWorkDialog } from "@/components/requests/dialogs";
import { ApplyLeaveDialog } from "@/components/leave/apply-leave-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtDate, toDate } from "@/lib/format";
import { errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const home = useHome();
  const features = useFeatures();
  const [punchOpen, setPunchOpen] = useState(false);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [del, setDel] = useState<{ iso: string; label: string } | null>(null);
  const d = home.data;

  const actions = [
    { href: "/attendance", label: "Attendance", icon: Clock3, tone: "text-success bg-success/15" },
    { href: "/leave", label: "Leave", icon: CalendarDays, tone: "text-info bg-info/15" },
    { href: "/salary", label: "Salary", icon: WalletCards, tone: "text-warning bg-warning/15" },
    { href: "/requests", label: "Requests", icon: ClipboardList, tone: "text-violet-300 bg-primary/20" },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_330px]">
      <div className="min-w-0 space-y-6">
        {home.isError ? (
          <ErrorState message={errorMessage(home.error)} onRetry={() => home.refetch()} />
        ) : (
          <div className="space-y-3">
            <HeroCard data={d} updatedAt={home.dataUpdatedAt} loading={home.isLoading} />
            <LeaveTimeCard home={d} updatedAt={home.dataUpdatedAt} loading={home.isLoading} />
          </div>
        )}

        <section>
          <SectionTitle title="Today's Timeline" href="/attendance" />
          {(features.punch_request || features.leave_request) && (
            <div className="mb-2.5 grid grid-cols-2 gap-2">
              {features.punch_request && (
                <button
                  type="button"
                  onClick={() => setPunchOpen(true)}
                  className={cn("flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-[13px] font-semibold text-white shadow-md shadow-primary/25 transition-colors hover:bg-primary/90 active:scale-[0.98]", !features.leave_request && "col-span-2")}
                >
                  <Fingerprint className="size-4" /> Punch Request
                </button>
              )}
              {features.leave_request && (
                <button
                  type="button"
                  onClick={() => setLeaveOpen(true)}
                  className={cn("flex h-11 items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 text-[13px] font-semibold text-violet-200 transition-colors hover:border-primary/70 hover:bg-primary/20 active:scale-[0.98]", !features.punch_request && "col-span-2")}
                >
                  <CalendarPlus className="size-4" /> Leave Request
                </button>
              )}
            </div>
          )}
          <div className="space-y-2">
            {home.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-11 rounded-xl" />)}
            {d && d.punches.length === 0 && (
              <Surface className="rounded-xl px-4 py-4 text-center text-xs text-muted-foreground">No punches yet today.</Surface>
            )}
            {d?.punches.map((p, i) => (
              <PunchRow
                key={`${p.time_iso}-${i}`}
                index={i}
                time={p.time}
                type={p.type}
                remote={p.punch_mode === "REMOTE"}
                onDelete={features.delete_punch && p.time_iso ? () => setDel({ iso: p.time_iso!, label: p.time }) : undefined}
              />
            ))}
          </div>
        </section>

        <section>
          <SectionTitle title="Quick Actions" />
          <Stagger className="grid grid-cols-4 gap-2 sm:gap-3">
            {actions.map((a) => (
              <StaggerItem key={a.href}>
                <Link href={a.href}>
                  <PressCard className="flex h-full flex-col items-center gap-2 rounded-2xl border border-white/[0.06] bg-card px-1 py-3 transition-colors hover:border-white/10 hover:bg-accent/40 sm:py-4">
                    <span className={cn("grid size-10 place-items-center rounded-xl sm:size-11", a.tone)}>
                      <a.icon className="size-[18px]" />
                    </span>
                    <span className="text-[11px] font-medium sm:text-xs">{a.label}</span>
                  </PressCard>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
          <div className="mt-2 grid gap-2 sm:mt-3 sm:grid-cols-2 sm:gap-3">
            <BannerLink href="/holidays" icon={<CalendarRange className="size-[18px]" />} title="Holidays Calendar" subtitle="View all upcoming holidays" tone="text-amber-300 bg-amber-400/15" />
            {features.remote_work_request ? (
              <BannerButton onClick={() => setRemoteOpen(true)} icon={<Wifi className="size-[18px]" />} title="Remote Work" subtitle="Request to work from home" tone="text-info bg-info/15" />
            ) : (
              <BannerLink href="/profile" icon={<House className="size-[18px]" />} title="My Profile" subtitle="Personal details & security" tone="text-violet-300 bg-primary/15" />
            )}
          </div>
        </section>
      </div>

      <aside className="min-w-0 space-y-6">
        <section>
          <SectionTitle title="Upcoming Holidays" href="/holidays" />
          <div className="space-y-2">
            {home.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
            {d && d.upcoming_holidays.length === 0 && <EmptyState className="py-6" title="No upcoming holidays" />}
            {d?.upcoming_holidays.map((h, i) => <HolidayCard key={h.id} name={h.holiday_name} date={h.date} day={h.day_name} index={i} />)}
          </div>
        </section>

        <section>
          <SectionTitle title="Your Upcoming Leaves" href="/leave" />
          <div className="space-y-2">
            {d && d.upcoming_leaves.length === 0 && (
              <Surface className="px-4 py-4 text-center text-xs text-muted-foreground">No upcoming leave.</Surface>
            )}
            {d?.upcoming_leaves.map((l) => (
              <Link key={l.id} href="/leave" className="block">
                <Surface className="flex items-center gap-3 p-3 transition-colors hover:bg-accent/60">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-info/15 text-xs font-bold text-info">
                    {l.leave_type.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{l.leave_type}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {fmtDate(l.from_date, "dd MMM")}
                      {l.to_date !== l.from_date && ` – ${fmtDate(l.to_date, "dd MMM yyyy")}`} · {Number(l.total_leave_days ?? 0)} day(s)
                    </span>
                  </span>
                  <StatusPill status={l.status === "REQUESTED" ? "Pending" : l.status} />
                </Surface>
              </Link>
            ))}
            {d?.upcoming_remote_work.map((r) => (
              <Surface key={`r${r.id}`} className="flex items-center gap-3 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-violet-300"><Wifi className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">Remote work</span>
                  <span className="block text-[11px] text-muted-foreground">{fmtDate(r.start_date, "dd MMM")} – {fmtDate(r.end_date, "dd MMM")} · {r.total_days} day(s)</span>
                </span>
                <StatusPill status={r.status} />
              </Surface>
            ))}
          </div>
        </section>
      </aside>

      <PunchRequestDialog open={punchOpen} onOpenChange={setPunchOpen} />
      <RemoteWorkDialog open={remoteOpen} onOpenChange={setRemoteOpen} />
      <ApplyLeaveDialog open={leaveOpen} onOpenChange={setLeaveOpen} />
      <DeletePunchDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} punchIso={del?.iso ?? null} label={del?.label} />
    </div>
  );
}

export function HolidayCard({ name, date, day, index = 0, muted }: { name: string; date: string; day: string; index?: number; muted?: boolean }) {
  const d = toDate(date);
  return (
    <FadeIn delay={index * 0.05}>
        <Surface className={cn("flex items-center gap-3 p-3 transition-colors hover:bg-accent/50", muted && "opacity-55")}>
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-center leading-none ring-1 ring-primary/15">
            <span>
              <span className="block text-base font-bold">{d ? fmtDate(d, "dd") : "--"}</span>
              <span className="mt-0.5 block text-[9px] font-semibold tracking-wider text-violet-300 uppercase">{d ? fmtDate(d, "MMM") : ""}</span>
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold">{name}</span>
            <span className="block text-[11px] text-muted-foreground">{day}</span>
          </span>
        </Surface>
    </FadeIn>
  );
}

function BannerInner({ icon, title, subtitle, tone }: { icon: React.ReactNode; title: string; subtitle: string; tone: string }) {
  return (
    <PressCard className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-card p-3 transition-colors hover:border-white/10 hover:bg-accent/40">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}>{icon}</span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-[13px] font-semibold">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{subtitle}</span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </PressCard>
  );
}
function BannerLink(p: { href: string; icon: React.ReactNode; title: string; subtitle: string; tone: string }) {
  return <Link href={p.href} className="block"><BannerInner {...p} /></Link>;
}
function BannerButton(p: { onClick: () => void; icon: React.ReactNode; title: string; subtitle: string; tone: string }) {
  return <button type="button" className="w-full" onClick={p.onClick}><BannerInner {...p} /></button>;
}
