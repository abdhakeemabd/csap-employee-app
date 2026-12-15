"use client";

import { motion } from "motion/react";
import { CalendarMinus2, Check, CircleX, Clock3, Hourglass, Sunrise } from "lucide-react";
import type { AttendanceLogResp } from "@/lib/api/types";
import { Surface } from "@/components/shared/page";
import { cn } from "@/lib/utils";
import { hoursText } from "./utils";

type Summary = AttendanceLogResp["month_summary"];

const TILES = [
  { key: "days_present", label: "Present", Icon: Check, tile: "from-teal-300/[0.07] border-teal-300/[0.09]", chip: "bg-teal-300/12 text-teal-300", value: "text-teal-300" },
  { key: "days_absent", label: "Absent", Icon: CircleX, tile: "from-pink-300/[0.06] border-pink-300/[0.08]", chip: "bg-red-400/14 text-red-300", value: "text-red-300" },
  { key: "days_late", label: "Late", Icon: Clock3, tile: "from-amber-300/[0.08] border-amber-300/[0.09]", chip: "bg-amber-300/14 text-amber-300", value: "text-amber-300" },
  { key: "days_half_day", label: "Half day", Icon: Sunrise, tile: "from-blue-300/[0.06] border-blue-300/[0.08]", chip: "bg-blue-300/12 text-blue-300", value: "text-blue-300" },
  { key: "days_on_leave", label: "On leave", Icon: CalendarMinus2, tile: "from-violet-400/[0.08] border-violet-400/[0.1]", chip: "bg-violet-400/16 text-violet-300", value: "text-violet-300" },
] as const;

/** Month summary: 3×2 grid of tinted stat tiles. */
export function MonthSummary({ title, summary, workingDays, loading }: { title: string; summary?: Summary; workingDays: number | null; loading: boolean }) {
  return (
    <Surface className="min-w-0 p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-[15px] leading-[19px] font-semibold">{title}</h2>
        {workingDays !== null && (
          <p className="text-[13px] leading-[17px] text-white/45">
            {workingDays} working {workingDays === 1 ? "day" : "days"} so far
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {TILES.map((t, i) => (
          <Tile key={t.key} index={i} label={t.label} icon={<t.Icon className="size-[17px]" strokeWidth={1.75} />} tile={t.tile} chip={t.chip}>
            <span className={cn("text-[36px] leading-10 font-semibold tabular", t.value)}>{loading || !summary ? "–" : summary[t.key]}</span>
          </Tile>
        ))}
        <Tile index={5} label="Hours" icon={<Hourglass className="size-[17px]" strokeWidth={1.75} />} tile="from-white/[0.05] border-white/[0.08]" chip="bg-white/[0.08] text-white/80">
          <span className="text-xl leading-6 font-semibold tabular">{loading || !summary ? "–" : hoursText(summary.total_hours)}</span>
        </Tile>
      </div>
    </Surface>
  );
}

function Tile({ index, label, icon, tile, chip, children }: { index: number; label: string; icon: React.ReactNode; tile: string; chip: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35 }}
      className={cn("flex h-[122px] min-w-0 flex-col rounded-[20px] border bg-gradient-to-br to-white/[0.02] p-5", tile)}
    >
      <div className="flex items-center gap-2.5">
        <span className={cn("grid size-[34px] shrink-0 place-items-center rounded-[10px]", chip)}>{icon}</span>
        <span className="truncate text-[13px] leading-[17px] text-white/70">{label}</span>
      </div>
      <div className="mt-auto flex h-10 items-center">{children}</div>
    </motion.div>
  );
}
