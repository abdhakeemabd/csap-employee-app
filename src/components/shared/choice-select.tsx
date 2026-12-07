"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string };

export function ChoiceSelect({
  value, onChange, options, placeholder = "Select", className,
}: { value: string; onChange: (v: string) => void; options: Opt[]; placeholder?: string; className?: string }) {
  return (
    <Select items={options} value={value || null} onValueChange={(v) => onChange((v as string) ?? "")}>
      <SelectTrigger className={cn("h-10 w-full rounded-xl border-white/10 bg-background/60 px-3 text-sm", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="rounded-xl" alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="rounded-lg py-2 text-[13px]">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
