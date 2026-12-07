"use client";

import { motion } from "motion/react";
import { Trash2, Wifi } from "lucide-react";
import { Pill } from "./page";
import { cn } from "@/lib/utils";

export function PunchRow({
  time, type, remote, regularized, onDelete, index = 0, compact,
}: {
  time: string;
  type: "IN" | "OUT";
  remote?: boolean;
  regularized?: boolean;
  onDelete?: () => void;
  index?: number;
  compact?: boolean;
}) {
  const isIn = type === "IN";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35 }}
      className={cn(
        "group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-card/80 px-3.5 transition-colors hover:border-white/10 hover:bg-card",
        compact ? "py-2" : "py-2.5",
      )}
    >
      <span className={cn("size-2 shrink-0 rounded-full", isIn ? "bg-success shadow-[0_0_10px] shadow-success/60" : "bg-warning shadow-[0_0_10px] shadow-warning/60")} />
      <span className="w-[4.1rem] shrink-0 text-xs text-muted-foreground tabular">{time}</span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
        {isIn ? "Checked In" : "Checked Out"}
        {remote && <Wifi className="ml-2 inline size-3.5 text-info" aria-label="Remote" />}
        {regularized && <span className="ml-2 text-[10px] font-medium text-violet-300 uppercase">Regularised</span>}
      </span>
      <Pill tone={isIn ? "success" : "danger"} className="w-11 justify-center">{isIn ? "In" : "Out"}</Pill>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="Request punch deletion"
          className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </motion.div>
  );
}
