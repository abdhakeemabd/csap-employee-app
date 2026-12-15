"use client";

import { motion } from "motion/react";
import type { LeaveCard } from "@/lib/api/types";
import { Surface } from "@/components/shared/page";
import { toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Figma ring colours: casual violet-400, sick teal-300, earned pink-300, comp off amber-300. */
const BY_NAME: [RegExp, string][] = [
  [/casual/i, "#a78bfa"],
  [/sick|medical/i, "#5eead4"],
  [/earn|privilege|annual/i, "#f9a8d4"],
  [/comp/i, "#fcd34d"],
];
const FALLBACK = ["#a78bfa", "#5eead4", "#f9a8d4", "#fcd34d", "#93c5fd"];

export function ringColor(name: string | null | undefined, index: number) {
  return BY_NAME.find(([re]) => re.test(name ?? ""))?.[1] ?? FALLBACK[index % FALLBACK.length];
}

const SIZE = 132;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** Leave balance card: 132px ring gauge (days left of allocation), leave name and "N used in YYYY". */
export function BalanceCard({ card, index, yearLabel }: { card: LeaveCard; index: number; yearLabel?: string }) {
  const total = toNumber(card.allocated);
  const used = toNumber(card.used);
  const left = toNumber(card.left);
  const pct = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const color = ringColor(card.leave_type, index);
  const exhausted = total > 0 && left <= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      whileHover={{ y: -3 }}
      className="min-w-0"
    >
      <Surface className="flex h-full flex-col items-center px-4 pt-[22px] pb-6 text-center">
        <div className="relative size-[108px] shrink-0 sm:size-[132px]">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full -rotate-90">
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke="rgb(255 255 255 / 0.07)" strokeWidth={STROKE} fill="none" />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke={color}
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={C}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - pct) }}
              transition={{ duration: 1, delay: 0.2 + index * 0.06, ease: [0.22, 1, 0.36, 1] }}
              style={{ filter: `drop-shadow(0 0 10px ${color}55)` }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={cn("text-[28px] leading-[34px] font-semibold tabular sm:text-[34px] sm:leading-10", exhausted && "text-red-300")}>
              {Number(left)}
            </span>
            <span className="text-[11px] leading-[15px] text-white/55">of {Number(total)} left</span>
          </div>
        </div>
        <p className="mt-4 w-full truncate text-[15px] leading-[19px] font-semibold">{card.leave_type}</p>
        <p className="mt-0.5 text-[13px] leading-[17px] text-white/55">
          {Number(used)} used{yearLabel ? ` in ${yearLabel}` : ""}
        </p>
      </Surface>
    </motion.div>
  );
}
