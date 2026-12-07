"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { Logo } from "@/components/shared/logo";

// Deterministic star field (same on server and client).
const STARS = Array.from({ length: 60 }, (_, i) => {
  // Rounded so server and browser produce byte-identical styles (avoids hydration mismatch).
  const r = (n: number) => Math.round((((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1) * 1000) / 1000;
  return { x: Math.round(r(1) * 1000) / 10, y: Math.round(r(2) * 700) / 10, s: r(3) > 0.85 ? 2.5 : r(3) > 0.5 ? 1.5 : 1, d: Math.round(r(4) * 40) / 10, o: Math.round((0.25 + r(5) * 0.6) * 100) / 100 };
});

/** Shared backdrop from csapsuite.com: dark dome with a glowing purple rim and stars. */
export function BrandBackdrop({ rimTop = "62%" }: { rimTop?: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-[#140726]">
      {/* purple glow rim */}
      <div className="absolute left-1/2 aspect-[2.1/1] w-[190%] -translate-x-1/2 rounded-[50%] bg-[#4E0D96] blur-[26px]" style={{ bottom: `calc(100% - ${rimTop} - 8px)` }} />
      {/* dark dome */}
      <div className="absolute left-1/2 aspect-[2.1/1] w-[190%] -translate-x-1/2 rounded-[50%] bg-[#0A0C10]" style={{ bottom: `calc(100% - ${rimTop} + 14px)` }} />
      {/* soft violet bloom under the rim */}
      <div className="absolute left-1/2 h-72 w-[80%] -translate-x-1/2 rounded-full bg-[#7d2ae8]/25 blur-[90px]" style={{ top: rimTop }} />
      {STARS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-white"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s }}
          animate={{ opacity: [s.o * 0.3, s.o, s.o * 0.3] }}
          transition={{ duration: 3 + s.d, repeat: Infinity, delay: s.d, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

export function LoginShowcase() {
  return (
    <div className="relative hidden lg:block">
      <div className="relative z-10 flex h-full flex-col px-12 pt-10 xl:px-16">
        <Logo subtitle={null} />

        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="relative m-auto w-full max-w-[720px] pt-[8vh]"
        >
          <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1.2 }}>
            <Image
              src="/brand/laptop-dashboard.webp"
              alt="CSAPSUITE dashboard"
              width={1190}
              height={803}
              priority
              className="h-auto w-full drop-shadow-[0_30px_60px_rgba(78,13,150,0.55)]"
            />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
