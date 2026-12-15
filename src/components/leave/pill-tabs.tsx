"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

type Opt<V extends string> = { value: V; label: React.ReactNode; count?: number };

/** Figma segmented control: white/4 track, 36px tabs, white active pill with dark text, muted count. */
export function PillTabs<V extends string>({
  value, onChange, options, className,
}: { value: V; onChange: (v: V) => void; options: Opt<V>[]; className?: string }) {
  const id = useId();
  return (
    <div role="tablist" className={cn("flex gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] p-[5px]", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "relative flex h-9 flex-1 items-center justify-center gap-2 rounded-full px-[18px] text-sm font-medium whitespace-nowrap transition-colors sm:flex-none",
              active ? "text-neutral-950" : "text-white/60 hover:text-white",
            )}
          >
            {active && (
              <motion.span
                layoutId={`pill-tab-${id}`}
                className="absolute inset-0 rounded-full bg-white shadow-[0_6px_18px_-6px_rgb(255_255_255/0.35)]"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
            {o.count !== undefined && (
              <span className={cn("relative text-xs leading-[15px] tabular", active ? "text-neutral-500" : "text-white/40")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
