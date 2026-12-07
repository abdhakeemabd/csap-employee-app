"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

export type YM = { year: number; month: number }; // month 1-12

export function currentYM(): YM {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export function shiftYM({ year, month }: YM, delta: number): YM {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export function MonthPicker({ value, onChange, allowFuture = false }: { value: YM; onChange: (v: YM) => void; allowFuture?: boolean }) {
  const cur = currentYM();
  const atMax = !allowFuture && value.year === cur.year && value.month === cur.month;
  return (
    <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.08] bg-card p-0.5">
      <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Previous month" onClick={() => onChange(shiftYM(value, -1))}>
        <ChevronLeft />
      </Button>
      <span className="min-w-20 text-center text-xs font-medium tabular sm:text-[13px]">{format(new Date(value.year, value.month - 1, 1), "MMM yyyy")}</span>
      <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Next month" disabled={atMax} onClick={() => onChange(shiftYM(value, 1))}>
        <ChevronRight />
      </Button>
    </div>
  );
}
