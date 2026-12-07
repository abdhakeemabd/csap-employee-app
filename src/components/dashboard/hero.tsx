"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { MapPin, RefreshCw, Wifi, WifiOff } from "lucide-react";
import type { HomeResp } from "@/lib/api/types";
import { hhmmss } from "@/lib/format";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

export function HeroCard({ data, updatedAt, loading }: { data?: HomeResp; updatedAt: number; loading: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const running = !!data?.is_currently_in;
  const seconds = (data?.total_worked_seconds ?? 0) + (running ? Math.max(0, (now - updatedAt) / 1000) : 0);
  const [h, m, s] = hhmmss(seconds).split(":");

  return (
    <motion.section
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="bg-hero relative overflow-hidden rounded-2xl p-4 text-white shadow-xl shadow-primary/20 sm:p-6"
    >
      <motion.div
        aria-hidden
        className="absolute -top-20 -right-12 size-56 rounded-full bg-fuchsia-300/25 blur-3xl"
        animate={{ scale: [1, 1.15, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.12)_1px,transparent_0)] [background-size:22px_22px] opacity-40" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs text-white/80 sm:text-[13px]">{format(new Date(now), "EEE, dd MMM yyyy")}</p>
          <p className="mt-0.5 text-[10px] tracking-[0.16em] text-white/60 uppercase">Today&apos;s worked time</p>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap backdrop-blur">
          <span className="relative flex size-2">
            {running && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-300 opacity-75" />}
            <span className={`relative inline-flex size-2 rounded-full ${running ? "bg-emerald-300" : "bg-white/50"}`} />
          </span>
          {loading ? "Loading…" : running ? "Checked In" : data?.latest_punch ? "Checked Out" : "Not checked in"}
        </span>
      </div>

      <div className="relative mt-3 flex items-end justify-between gap-4 sm:mt-4">
      <div className="flex items-end gap-0.5 font-bold tabular">
        {loading ? (
          <Skeleton className="h-11 w-48 bg-white/20" />
        ) : (
          <>
            <TimeUnit v={h} />
            <Colon />
            <TimeUnit v={m} />
            <Colon />
            <TimeUnit v={s} small />
          </>
        )}
      </div>
      {!loading && data && (
        <dl className="hidden gap-2 sm:flex">
          <MiniStat label="First in" value={data.punches.find((p) => p.type === "IN")?.time ?? "--"} />
          <MiniStat label="Last punch" value={data.latest_punch?.time ?? "--"} />
          <MiniStat label="Punches" value={String(data.punches.length)} />
        </dl>
      )}
      </div>

      <div className="relative mt-3 flex flex-wrap items-center gap-1.5 text-[11px] sm:mt-4">
        {data?.today_status_text && <Chip>{data.today_status_text}</Chip>}
        {data?.work_status && <Chip>{data.work_status}</Chip>}
        {data?.work_mode && (
          <Chip>
            {data.is_remote_today ? <Wifi className="size-3" /> : <MapPin className="size-3" />}
            {data.work_mode}
          </Chip>
        )}
        {data?.device_last_communicated && (
          <Chip>
            {data.device_status ? <RefreshCw className="size-3" /> : <WifiOff className="size-3" />}
            {data.device_last_communicated}
          </Chip>
        )}
      </div>
    </motion.section>
  );
}

function TimeUnit({ v, small }: { v: string; small?: boolean }) {
  return (
    <motion.span
      key={v}
      initial={{ y: -8, opacity: 0.4 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.25 }}
      className={small ? "pb-1 text-xl text-white/70 sm:text-2xl" : "text-[2.75rem] leading-none sm:text-5xl"}
    >
      {v}
    </motion.span>
  );
}
const Colon = () => <span className="pb-1 text-3xl text-white/50 sm:text-4xl">:</span>;
const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2.5 py-1 font-medium text-white/90 ring-1 ring-white/15 backdrop-blur">
    {children}
  </span>
);
const MiniStat = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-[5.5rem] rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10 backdrop-blur">
    <dt className="text-[10px] tracking-wide text-white/60 uppercase">{label}</dt>
    <dd className="mt-0.5 text-[13px] font-semibold tabular">{value}</dd>
  </div>
);
