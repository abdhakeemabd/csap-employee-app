"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Inbox, RefreshCw, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { easeOut } from "@/components/motion";

export function PageHeader({
  title, subtitle, back, actions, className,
}: { title: string; subtitle?: React.ReactNode; back?: boolean | string; actions?: React.ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: easeOut }}
      className={cn("mb-5 flex flex-wrap items-center gap-3", className)}
    >
      {back && (
        <Button
          variant="secondary"
          size="icon"
          className="size-9 rounded-xl"
          aria-label="Go back"
          onClick={() => (typeof back === "string" ? router.push(back) : router.back())}
        >
          <ChevronLeft className="size-4.5" />
        </Button>
      )}
      <div className="min-w-[9rem] flex-1">
        <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </motion.header>
  );
}

export function SectionTitle({ title, href, action, className }: { title: string; href?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-2.5 flex items-center justify-between gap-2", className)}>
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      {href ? (
        <Link href={href} className="inline-flex items-center gap-0.5 rounded-md text-xs font-medium text-violet-300 transition-colors hover:text-white">
          View all <ChevronRight className="size-3.5" />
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
  success: "bg-success/12 text-success ring-success/20",
  danger: "bg-destructive/12 text-destructive ring-destructive/20",
  warning: "bg-warning/12 text-warning ring-warning/20",
  info: "bg-info/12 text-info ring-info/20",
  primary: "bg-primary/15 text-violet-300 ring-primary/25",
  muted: "bg-white/5 text-muted-foreground ring-white/10",
} as const;
export type Tone = keyof typeof TONES;

export function Pill({ tone = "muted", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ring-1 ring-inset", TONES[tone], className)}>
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
  return <Pill tone={statusTone(status)} className={className}>{status.replace(/_/g, " ")}</Pill>;
}

export function Surface({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-white/[0.06] bg-card", className)} {...props} />;
}
