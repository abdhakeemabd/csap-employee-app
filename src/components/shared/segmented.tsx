"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

type Opt<V extends string> = { value: V; label: React.ReactNode; count?: number };

export function Segmented<V extends string>({
  value, onChange, options, className,
}: { value: V; onChange: (v: V) => void; options: Opt<V>[]; className?: string }) {
  const id = useId();
  return (
    <div role="tablist" className={cn("flex gap-1 overflow-x-auto rounded-xl border border-white/[0.06] bg-card p-1 no-scrollbar", className)}>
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
              "relative flex h-8 min-w-max flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors sm:h-9 sm:text-[13px]",
              active ? "text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg bg-primary shadow-md shadow-primary/30"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
            {!!o.count && (
              <span className={cn("relative rounded-full px-1.5 text-[10px] font-semibold", active ? "bg-white/20" : "bg-white/10")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
