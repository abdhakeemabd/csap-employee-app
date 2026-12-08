"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { BadgeCheck, Bell, Building2, ChevronRight, LogOut, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { PageHeader, Surface } from "@/components/shared/page";
import { LogoutDialog } from "@/components/shared/logout-dialog";
import { useAuth } from "@/lib/auth";

export function AdminProfile() {
  const { session, logout } = useAuth();
  const c = session?.company_details;
  const name = c?.company_name ?? session?.session_data.name ?? "Company";
  const rows = [
    { icon: Building2, label: "Legal name", value: c?.legal_name },
    { icon: BadgeCheck, label: "Company ID", value: c?.company_id },
    { icon: UserRound, label: "Primary contact", value: c?.primary_contact },
    { icon: Phone, label: "Mobile", value: c?.mobile },
    { icon: Mail, label: "Email", value: c?.email },
    { icon: UserRound, label: "Username", value: session?.session_data.username },
  ];

  return (
    <div>
      <PageHeader title="Profile" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative mb-5 overflow-hidden rounded-2xl p-5 text-white shadow-xl shadow-primary/20 sm:p-6">
        <div className="absolute -right-16 -bottom-24 size-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-2xl bg-white/15 text-2xl font-bold backdrop-blur">{name.charAt(0).toUpperCase()}</span>
          <div className="min-w-0">
            <p className="truncate text-xl font-bold sm:text-2xl">{name}</p>
            <p className="text-xs text-white/75">Company Admin</p>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-2.5 text-[15px] font-semibold">Company details</h2>
          <Surface className="grid p-2 sm:grid-cols-2">
            {rows.map((f) => (
              <div key={f.label} className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-violet-300"><f.icon className="size-3.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">{f.label}</span>
                  <span className="block text-[13px] leading-snug font-medium [overflow-wrap:anywhere]">{f.value || "—"}</span>
                </span>
              </div>
            ))}
          </Surface>
          <p className="mt-2 text-xs text-muted-foreground">To change company details, use the CSAP administrator website.</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold">Account</h2>
          <Surface className="divide-y divide-white/[0.05]">
            {[
              { href: "/profile/security", icon: ShieldCheck, title: "Security", subtitle: "Password & signed-in devices" },
              { href: "/notifications", icon: Bell, title: "Notifications", subtitle: "Alerts & reminders" },
            ].map((m) => (
              <Link key={m.href} href={m.href} className="flex items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-white/[0.03]">
                <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-violet-300"><m.icon className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">{m.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{m.subtitle}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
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
