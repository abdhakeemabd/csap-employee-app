"use client";

import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Tinted icon chips used across the profile (15–20% tint, 300-shade icon). */
export const CHIP = {
  violet: "bg-violet-400/15 text-violet-300",
  teal: "bg-teal-400/15 text-teal-300",
  pink: "bg-pink-400/15 text-pink-300",
  amber: "bg-amber-400/15 text-amber-300",
  blue: "bg-blue-400/15 text-blue-300",
  red: "bg-red-400/15 text-red-300",
  muted: "bg-white/[0.07] text-white/70",
} as const;
export type ChipTone = keyof typeof CHIP;

export function IconChip({ icon: Icon, tone = "violet", className }: { icon: LucideIcon; tone?: ChipTone; className?: string }) {
  return (
    <span className={cn("grid size-[42px] shrink-0 place-items-center rounded-xl", CHIP[tone], className)}>
      <Icon className="size-[18px]" strokeWidth={1.75} />
    </span>
  );
}

/** Tab card heading: 18px title + 13px muted subtitle. */
export function CardHead({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-[18px]">
      <h2 className="text-lg leading-[23px] font-semibold">{title}</h2>
      <p className="mt-1 text-[13px] leading-[17px] text-white/50">{subtitle}</p>
    </div>
  );
}

/** Field tile: at least 76px high (fills its grid row), 42px chip, 12px label, 14px value that wraps. */
export function FieldTile({ icon, tone, label, value, className }: { icon: LucideIcon; tone: ChipTone; label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("tile flex h-full min-h-[76px] min-w-0 items-center gap-3.5 p-4", className)}>
      <IconChip icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs leading-[15px] text-white/50">{label}</p>
        {/* Long values (department, shift) wrap to more lines instead of being cut off. */}
        <p className="mt-[3px] text-sm leading-[19px] font-medium [overflow-wrap:anywhere]">{value}</p>
      </div>
    </div>
  );
}

/** Violet switch, 50×30 with a 24px knob (Figma "Button - Toggle"). */
export function Toggle({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors outline-none focus-visible:ring-3 focus-visible:ring-violet-400/50",
        checked ? "bg-violet-600 shadow-[0_4px_16px_-4px_rgb(124_58_237/0.8)]" : "bg-white/[0.12]",
        className,
      )}
    >
      <span className={cn("absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow transition-transform duration-200", checked && "translate-x-5")} />
    </button>
  );
}

/** Settings group label (11px uppercase) followed by its rows. */
export function SettingGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="px-0.5 pt-1.5 text-[11px] leading-[14px] font-semibold tracking-[0.08em] text-white/40 uppercase">{title}</h3>
      {children}
    </section>
  );
}

type RowProps = { icon: LucideIcon; tone?: ChipTone; title: string; subtitle?: React.ReactNode; action?: React.ReactNode; badge?: React.ReactNode; className?: string };

function RowBody({ icon, tone = "muted", title, subtitle, badge }: RowProps) {
  return (
    <>
      <IconChip icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[15px] leading-[19px] font-medium">
          <span className="truncate">{title}</span>
          {badge}
        </p>
        {subtitle && <p className="mt-[3px] truncate text-xs leading-[15px] text-white/50">{subtitle}</p>}
      </div>
    </>
  );
}

/** Settings row: chip, title, subtitle and a pill button / toggle on the right. */
export function SettingRow(props: RowProps) {
  return (
    <div className={cn("tile flex min-h-[76px] items-center gap-3.5 px-4 py-3", props.className)}>
      <RowBody {...props} />
      {props.action && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{props.action}</div>}
    </div>
  );
}

/** Settings row that navigates (chevron on the right). */
export function SettingLink({ href, ...props }: RowProps & { href: string }) {
  return (
    <Link href={href} className={cn("tile group flex min-h-[76px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-white/[0.055]", props.className)}>
      <RowBody {...props} />
      <ChevronRight className="size-4 shrink-0 text-white/50 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** 38px translucent pill used for row actions ("Change password", "Sign out others"). */
export const ROW_BTN = "inline-flex h-[38px] items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.05] px-[17px] text-[13px] leading-[17px] font-medium whitespace-nowrap text-white transition-colors hover:bg-white/[0.1] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5";
