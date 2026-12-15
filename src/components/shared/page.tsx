"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Inbox, RefreshCw, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { easeOut } from "@/components/motion";

/**
 * Figma page header: weekday/date eyebrow (14px), 40px title, 48px pill actions aligned to the title baseline.
 * `eyebrow` replaces the date; `subtitle` adds a muted line under the title.
 */
export function PageHeader({
  title, subtitle, eyebrow, back, actions, className,
}: { title: string; subtitle?: React.ReactNode; eyebrow?: React.ReactNode; back?: boolean | string; actions?: React.ReactNode; className?: string }) {
  const router = useRouter();
  const d = new Date();
  const today = `${d.toLocaleDateString("en-GB", { weekday: "long" })}, ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`;
  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: easeOut }}
      className={cn("mb-7 flex flex-wrap items-end gap-x-3 gap-y-4", className)}
    >
      {back && (
        <Button
          variant="pill"
          size="icon"
          className="mb-0.5 size-11"
          aria-label="Go back"
          onClick={() => (typeof back === "string" ? router.push(back) : router.back())}
        >
          <ChevronLeft className="size-4.5" />
        </Button>
      )}
      <div className="min-w-[9rem] flex-1">
        <p className="text-sm leading-[19px] text-white/55">{eyebrow ?? today}</p>
        <h1 className="mt-2 truncate text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[40px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-white/55">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </motion.header>
  );
}

/** Card title row: 15px semibold title, optional violet "View all"-style link on the right. */
export function SectionTitle({ title, href, action, className }: { title: string; href?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex items-center justify-between gap-2", className)}>
      <h2 className="text-[15px] leading-[19px] font-semibold">{title}</h2>
      {href ? (
        <Link href={href} className="rounded-md text-[13px] font-medium text-violet-300 transition-colors hover:text-white">
          View all
        </Link>
      ) : (
        action
      )}
    </div>
  );
}

export function EmptyState({
  title, description, icon, image, className, action,
}: { title: string; description?: string; icon?: React.ReactNode; image?: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: easeOut }}
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-2xl px-6 py-10 text-center",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(closest-side,rgb(139_61_255/0.18),transparent)]" />
      {image ?? (
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          className="relative mb-4 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-primary/30 to-violet-900/30 text-primary ring-1 ring-primary/30"
        >
          {icon ?? <Inbox className="size-6" />}
        </motion.div>
      )}
      <p className="relative text-[15px] font-semibold">{title}</p>
      {description && <p className="relative mt-1 max-w-sm text-xs text-muted-foreground sm:text-sm">{description}</p>}
      {action && <div className="relative mt-4">{action}</div>}
    </motion.div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 px-6 py-8 text-center">
      <TriangleAlert className="size-6 text-destructive" />
      <p className="text-sm text-muted-foreground">{message ?? "Something went wrong while loading this."}</p>
      {onRetry && (
        <Button variant="secondary" className="rounded-xl" onClick={onRetry}>
          <RefreshCw /> Try again
        </Button>
      )}
    </div>
  );
}

const TONES = {
  success: "bg-teal-300/12 text-teal-300",
  danger: "bg-red-400/12 text-red-300",
  warning: "bg-amber-300/14 text-amber-300",
  info: "bg-blue-300/12 text-blue-300",
  primary: "bg-violet-400/16 text-violet-300",
  muted: "bg-white/[0.07] text-white/60",
} as const;
export type Tone = keyof typeof TONES;

/** Status pill (Figma: 22px high, 9px side padding, 11px medium, sentence case). */
export function Pill({ tone = "muted", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full px-[9px] text-[11px] font-medium whitespace-nowrap", TONES[tone], className)}>
      {children}
    </span>
  );
}

/** Maps any backend status string (approved, Pending, rejected, cancelled…) to a tone. */
export function statusTone(status?: string | null): Tone {
  const s = (status ?? "").toLowerCase();
  if (/(approv|paid|present|complete|success|active|accept)/.test(s)) return "success";
  if (/(reject|absent|fail|declin|lop)/.test(s)) return "danger";
  if (/(cancel|withdraw|inactive)/.test(s)) return "muted";
  if (/(pend|request|wait|process|review|half)/.test(s)) return "warning";
  return "primary";
}

export function StatusPill({ status, className }: { status?: string | null; className?: string }) {
  if (!status) return null;
  const label = status.replace(/_/g, " ").toLowerCase();
  return <Pill tone={statusTone(status)} className={className}>{label.charAt(0).toUpperCase() + label.slice(1)}</Pill>;
}

/** Figma "Section" card: translucent, 28px radius, 28px padding (+1px border). `tint` adds the corner glow. */
export function Surface({ className, tint, ...props }: React.ComponentProps<"div"> & { tint?: "violet" | "pink" | "amber" | "teal" }) {
  return <div className={cn("surface", tint && `surface-${tint}`, className)} {...props} />;
}
