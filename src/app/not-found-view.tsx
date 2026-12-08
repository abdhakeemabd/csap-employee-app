"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, CalendarDays, Clock3, House, PartyPopper, WalletCards, Compass } from "lucide-react";
import { BrandBackdrop } from "@/app/login/showcase";
import { Logo } from "@/components/shared/logo";

const LINKS = [
  { href: "/attendance", label: "Attendance", icon: Clock3, tone: "text-success bg-success/15" },
  { href: "/leave", label: "Leave", icon: CalendarDays, tone: "text-info bg-info/15" },
  { href: "/salary", label: "Salary", icon: WalletCards, tone: "text-warning bg-warning/15" },
  { href: "/holidays", label: "Holidays", icon: PartyPopper, tone: "text-rose-300 bg-rose-400/15" },
];

const ease = [0.22, 1, 0.36, 1] as const;

export function NotFoundView() {
  const router = useRouter();

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#0A0C10]">
      <BrandBackdrop rimTop="58%" />

      <header className="relative z-10 px-5 pt-5 sm:px-8 sm:pt-7">
        <Link href="/dashboard" aria-label="CSAPSUITE home" className="inline-block">
          <Logo subtitle={null} />
        </Link>
      </header>

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 pb-12 text-center">
        {/* floating 404 with an orbiting planet */}
        <div className="relative">
          <motion.div
            aria-hidden
            className="absolute top-1/2 left-1/2 size-[17rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-violet-400/20 sm:size-[22rem]"
            animate={{ rotate: 360 }}
            transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
          >
            <span className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rounded-full bg-gradient-to-br from-fuchsia-300 to-violet-600 shadow-[0_0_20px] shadow-fuchsia-400/70" />
          </motion.div>
          <motion.div
            aria-hidden
            className="absolute top-1/2 left-1/2 size-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7d2ae8]/30 blur-3xl sm:size-64"
            animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          />

          <motion.h1
            initial={{ opacity: 0, y: 30, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, ease }}
            aria-label="404"
            className="relative flex items-center justify-center font-[family-name:var(--font-display)] text-[5.25rem] leading-none font-extrabold tracking-tight whitespace-nowrap drop-shadow-[0_10px_40px_rgba(125,42,232,0.45)] sm:text-[10rem]"
          >
            <Digit d="4" delay={0} />
            <Digit d="0" delay={0.4} spin />
            <Digit d="4" delay={0.8} />
          </motion.h1>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25, ease }}
          className="relative mt-4 max-w-md"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(149,0,246,0.12)] px-3 py-1 text-[11px] font-medium text-[#DBC3EB] ring-1 ring-violet-400/20">
            <Compass className="size-3.5" /> Lost in space
          </span>
          <h2 className="mt-3 text-xl font-semibold sm:text-2xl">This page drifted out of orbit</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            The page you&apos;re looking for doesn&apos;t exist or may have been moved. Let&apos;s get you back on track.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4, ease }}
          className="relative mt-6 flex w-full max-w-xs flex-col gap-2 sm:max-w-none sm:flex-row sm:justify-center"
        >
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#7d2ae8] to-[#a855f7] px-6 text-sm font-semibold text-white shadow-lg shadow-[#7d2ae8]/35 transition-all hover:shadow-xl hover:shadow-[#7d2ae8]/50 active:scale-[0.98]"
          >
            <House className="size-4" /> Back to Home
          </Link>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/dashboard"))}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 text-sm font-medium text-foreground transition-colors hover:bg-white/[0.08] active:scale-[0.98]"
          >
            <ArrowLeft className="size-4" /> Go back
          </button>
        </motion.div>

        <motion.nav
          aria-label="Popular pages"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.55, ease }}
          className="relative mt-10 w-full max-w-lg"
        >
          <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Or jump to</p>
          <div className="grid grid-cols-4 gap-2">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="group flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#100d18]/80 px-1 py-3 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-violet-400/30 hover:bg-[#16111f]"
              >
                <span className={`grid size-9 place-items-center rounded-xl transition-transform group-hover:scale-110 ${l.tone}`}>
                  <l.icon className="size-4" />
                </span>
                <span className="text-[11px] font-medium sm:text-xs">{l.label}</span>
              </Link>
            ))}
          </div>
        </motion.nav>
      </section>

      <footer className="relative z-10 pb-5 text-center text-[11px] text-muted-foreground/70">
        © {new Date().getFullYear()} CSAPSUITE · Codesap
      </footer>
    </main>
  );
}

function Digit({ d, delay, spin }: { d: string; delay: number; spin?: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="inline-block bg-gradient-to-b from-white via-[#DDBCFF] to-[#8b3dff] bg-clip-text px-[0.02em] text-transparent"
      animate={spin ? { y: [0, -12, 0], rotate: [0, 6, -6, 0] } : { y: [0, -8, 0] }}
      transition={{ duration: spin ? 6 : 5, repeat: Infinity, ease: "easeInOut", delay }}
    >
      {d}
    </motion.span>
  );
}
