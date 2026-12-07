"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function StatTile({ label, value, icon, tone = "text-foreground", index = 0, className }: { label: string; value: React.ReactNode; icon?: React.ReactNode; tone?: string; index?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.35 }}
      className={cn("rounded-2xl border border-white/[0.06] bg-card p-3 sm:p-3.5", className)}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        {label}
        {icon && <span className={cn("[&_svg]:size-3.5", tone)}>{icon}</span>}
      </div>
      <p className={cn("mt-1 text-lg font-semibold tabular sm:text-xl", tone)}>{value}</p>
    </motion.div>
  );
}
