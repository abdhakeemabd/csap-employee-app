"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { currentYM, type YM } from "@/components/shared/month-picker";
import { cn } from "@/lib/utils";

/** Figma "All months" pill select (44px, calendar icon, chevron). The leave API filters by month, so it picks one month. */
export function MonthSelect({ value, onChange, className }: { value: YM; onChange: (v: YM) => void; className?: string }) {
  const [year, setYear] = useState(value.year);
  const now = currentYM();
  return (
    <DropdownMenu onOpenChange={(o) => o && setYear(value.year)}>
      <DropdownMenuTrigger
        className={cn(
          "flex h-11 items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.035] pr-[15px] pl-[17px] text-sm font-medium outline-none transition-colors hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-violet-400/50 sm:w-[193px]",
          className,
        )}
      >
        <CalendarDays className="size-[15px] shrink-0 text-white/70" strokeWidth={1.75} />
        <span className="flex-1 truncate text-left tabular">{format(new Date(value.year, value.month - 1, 1), "MMMM yyyy")}</span>
        <ChevronDown className="size-3.5 shrink-0 text-white/55" strokeWidth={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-2">
        <div className="mb-1 flex items-center justify-between px-1 py-1">
          <button type="button" aria-label="Previous year" onClick={() => setYear((y) => y - 1)} className="grid size-8 place-items-center rounded-full text-white/60 hover:bg-white/[0.07] hover:text-white">
            <ChevronLeft className="size-4" />
          </button>
          <span className="text-sm font-semibold tabular">{year}</span>
          <button type="button" aria-label="Next year" onClick={() => setYear((y) => y + 1)} className="grid size-8 place-items-center rounded-full text-white/60 hover:bg-white/[0.07] hover:text-white">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, i) => {
            const on = value.year === year && value.month === i + 1;
            const isNow = now.year === year && now.month === i + 1;
            return (
              <DropdownMenuItem
                key={i}
                onClick={() => onChange({ year, month: i + 1 })}
                className={cn(
                  "h-9 justify-center rounded-full text-[13px]",
                  on && "bg-white text-neutral-950 focus:bg-white focus:text-neutral-950",
                  isNow && !on && "ring-1 ring-violet-400/50 ring-inset",
                )}
              >
                {format(new Date(year, i, 1), "MMM")}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
