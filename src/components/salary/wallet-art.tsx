"use client";

import { motion } from "motion/react";

/** Floating wallet + coins illustration for the empty salary state. */
export function WalletArt() {
  const coins = [
    { x: -78, y: -18, d: 0, s: 30 },
    { x: 66, y: -30, d: 0.4, s: 34 },
    { x: -40, y: -60, d: 0.8, s: 26 },
    { x: 80, y: 40, d: 1.2, s: 24 },
    { x: -70, y: 50, d: 1.6, s: 20 },
  ];
  return (
    <div className="relative mx-auto -my-2 mb-1 grid size-44 scale-75 place-items-center">
      {coins.map((c, i) => (
        <motion.span
          key={i}
          className="absolute grid place-items-center rounded-full bg-gradient-to-br from-amber-200 to-amber-500 text-[10px] font-bold text-amber-800 shadow-lg shadow-amber-500/30 ring-2 ring-amber-100/60"
          style={{ width: c.s, height: c.s, left: `calc(50% + ${c.x}px - ${c.s / 2}px)`, top: `calc(50% + ${c.y}px - ${c.s / 2}px)` }}
          animate={{ y: [0, -8, 0], rotate: [0, 12, 0] }}
          transition={{ duration: 3, repeat: Infinity, delay: c.d, ease: "easeInOut" }}
        >
          ₹
        </motion.span>
      ))}
      <motion.div animate={{ y: [0, -6, 0], rotate: [-4, -1, -4] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="relative">
        <div className="absolute -top-6 left-4 h-14 w-20 -rotate-6 rounded-lg bg-gradient-to-br from-emerald-300 to-emerald-500" />
        <div className="absolute -top-4 left-10 h-14 w-16 rotate-12 rounded-lg bg-gradient-to-br from-rose-300 to-orange-400" />
        <div className="relative h-20 w-28 rounded-2xl bg-gradient-to-br from-violet-400 to-violet-700 shadow-2xl shadow-violet-900/60">
          <div className="absolute inset-2 rounded-xl border-2 border-dashed border-white/30" />
          <div className="absolute top-1/2 right-0 h-8 w-10 -translate-y-1/2 rounded-l-xl bg-violet-500 ring-2 ring-violet-300/40">
            <span className="absolute top-1/2 left-2.5 size-3 -translate-y-1/2 rounded-full bg-white/90" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
