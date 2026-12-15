"use client";

import { format } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { currentYM, shiftYM, type YM } from "@/components/shared/month-picker";

/** Figma header pill: ‹ 📅 December 2026 › (48px high, 40px round arrow buttons). */
export function MonthSwitcher({ value, onChange }: { value: YM; onChange: (v: YM) => void }) {
  const cur = currentYM();
  const atMax = value.year === cur.year && value.month === cur.month;
  const arrow =
    "grid size-10 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/[0.07] hover:text-white disabled:pointer-events-none disabled:opacity-35";
  return (
    <div className="flex h-12 items-center rounded-full border border-white/[0.08] bg-white/[0.035] px-[4px]">
      <button type="button" className={arrow} aria-label="Previous month" onClick={() => onChange(shiftYM(value, -1))}>
        <ChevronLeft className="size-4" strokeWidth={1.75} />
      </button>
      <span className="flex min-w-[136px] items-center justify-center gap-2 px-1 text-sm leading-[18px] font-medium tabular">
        <CalendarDays className="size-[15px] text-white/60" strokeWidth={1.75} />
        {format(new Date(value.year, value.month - 1, 1), "MMMM yyyy")}
      </span>
      <button type="button" className={arrow} aria-label="Next month" disabled={atMax} onClick={() => onChange(shiftYM(value, 1))}>
        <ChevronRight className="size-4" strokeWidth={1.75} />
      </button>
    </div>
  );
}
