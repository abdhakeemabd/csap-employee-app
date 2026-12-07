"use client";

import { motion } from "motion/react";
import type { LeaveCard } from "@/lib/api/types";
import { toNumber } from "@/lib/format";

const COLORS = ["#8b3dff", "#34d399", "#fb923c", "#60a5fa", "#f472b6", "#facc15"];

export function BalanceCard({ card, index }: { card: LeaveCard; index: number }) {
  const total = toNumber(card.allocated);
  const used = toNumber(card.used);
  const left = toNumber(card.left);
  const pct = total > 0 ? Math.min(1, used / total) : 0;
  const color = COLORS[index % COLORS.length];
  const r = 21;
  const c = 2 * Math.PI * r;
  const exhausted = total > 0 && left <= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      whileHover={{ y: -3 }}
      className="relative flex min-w-0 flex-col items-start gap-2 overflow-hidden rounded-2xl border border-white/[0.06] bg-card p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4"
    >
      <div className="absolute -top-10 -right-10 size-24 rounded-full opacity-20 blur-2xl" style={{ background: color }} />
      <svg width="52" height="52" viewBox="0 0 52 52" className="shrink-0 -rotate-90">
        <circle cx="26" cy="26" r={r} stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
        <motion.circle
          cx="26" cy="26" r={r} stroke={color} strokeWidth="6" fill="none" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1, delay: 0.2 + index * 0.06, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="relative w-full min-w-0">
        <p className="truncate text-xs text-muted-foreground">{card.leave_type}</p>
        <p className="text-xl font-bold tabular">
          {Number(used)}<span className="text-sm font-medium text-muted-foreground">/{Number(total)}</span>
        </p>
        <p className={exhausted ? "text-[11px] text-destructive" : "text-[11px] text-muted-foreground"}>
          {Number(used)} used · {Number(left)} left
        </p>
      </div>
    </motion.div>
  );
}
