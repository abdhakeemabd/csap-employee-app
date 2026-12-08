"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Building2, ChevronRight, CircleCheck, CircleX, Hourglass, Plane, UsersRound } from "lucide-react";
import { ErrorState, SectionTitle, Surface } from "@/components/shared/page";
import { StatTile } from "@/components/shared/stat";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Stagger, StaggerItem } from "@/components/motion";
import { KIND_LABEL } from "./approvals-view";
import { ADMIN_KINDS, useCompanyHome, usePendingCounts } from "@/lib/api/admin-hooks";
import { errorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";

const TAB: Record<string, string> = { LEAVE: "leave", PUNCH: "attendance", DELETE_PUNCH: "delete_punch", REMOTE: "remote", ADVANCE: "advance" };

export function AdminHome() {
  const { session } = useAuth();
  const q = useCompanyHome();
  const { counts, total } = usePendingCounts();
  const d = q.data;

  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-primary/20 sm:p-6">
        <div className="absolute -right-16 -bottom-24 size-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative">
          <p className="text-xs text-white/75">{d?.date ?? "Today"}</p>
          <h1 className="mt-1 text-xl font-bold sm:text-2xl">{d?.company_name ?? session?.company_details?.company_name ?? "Your company"}</h1>
          <p className="mt-1 text-xs text-white/80">
            {d ? `${d.present} of ${d.total_employees} staff present across ${d.total_branches} branch${d.total_branches === 1 ? "" : "es"}` : "Loading today's overview…"}
          </p>
        </div>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {!d
          ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[74px] rounded-2xl" />)
          : [
              { label: "Employees", value: d.total_employees, icon: <UsersRound />, tone: "text-foreground", href: "/admin/employees" },
              { label: "Present", value: d.present, icon: <CircleCheck />, tone: "text-success", href: "/admin/attendance?tab=present" },
              { label: "Absent", value: d.absent, icon: <CircleX />, tone: "text-destructive", href: "/admin/attendance?tab=absent" },
              { label: "On leave", value: d.on_leave, icon: <Plane />, tone: "text-info", href: "/admin/attendance?tab=on_leave" },
              { label: "Not marked", value: d.pending, icon: <Hourglass />, tone: "text-warning", href: "/admin/attendance?tab=pending" },
            ].map(({ href, ...s }, i) => (
              <Link key={s.label} href={href} className={i === 4 ? "col-span-2 sm:col-span-1" : undefined}>
                <StatTile index={i} {...s} className="h-full transition-colors hover:border-white/15" />
              </Link>
            ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section>
          <SectionTitle title={`Pending approvals${total ? ` · ${total}` : ""}`} href="/admin/approvals" />
          <Surface className="divide-y divide-white/[0.05]">
            {ADMIN_KINDS.map((k) => (
              <Link key={k} href={`/admin/approvals?tab=${TAB[k]}`} className="flex items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-white/[0.03]">
                <span className="flex-1 text-[13px] font-medium">{KIND_LABEL[k]}</span>
                {counts[k] === undefined ? (
                  <Skeleton className="h-5 w-8 rounded-full" />
                ) : (
                  <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular ${counts[k] ? "bg-warning/15 text-warning" : "bg-white/5 text-muted-foreground"}`}>
                    {counts[k]}
                  </span>
                )}
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </Surface>
        </section>

        <section>
          <SectionTitle title="Branches" href="/admin/branches" />
          {!d ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
          ) : (
            <Stagger className="grid gap-2 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {d.branches.map((b) => (
                <StaggerItem key={b.id}>
                  <Link href={`/admin/branches/${b.id}`}>
                    <Surface className="p-3.5 transition-colors hover:border-white/15">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-violet-300"><Building2 className="size-4" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold">{b.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">Manager: {b.manager_name}</p>
                        </div>
                        <span className="text-xs text-muted-foreground tabular">{b.present}/{b.total_employees}</span>
                      </div>
                      <Progress value={b.total_employees ? (b.present / b.total_employees) * 100 : 0} className="mt-3 h-1.5" />
                      <div className="mt-2 flex gap-3 text-[11px] text-muted-foreground">
                        <span className="text-success">{b.present} present</span>
                        <span className="text-destructive">{b.absent} absent</span>
                        <span className="text-info">{b.on_leave} on leave</span>
                      </div>
                    </Surface>
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </section>
      </div>
    </div>
  );
}
