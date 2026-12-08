"use client";

import { Combobox } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string };

/** Select-style dropdown with a search box at the top of the list. Starts empty until the user picks. */
export function ChoiceSelect({
  value, onChange, options, placeholder = "Select", className, searchPlaceholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  options: Opt[];
  placeholder?: string;
  className?: string;
  searchPlaceholder?: string;
}) {
  const selected = options.find((o) => o.value === value) ?? null;
  return (
    <Combobox.Root
      items={options}
      value={selected}
      onValueChange={(o) => onChange((o as Opt | null)?.value ?? "")}
      itemToStringLabel={(o: Opt) => o.label}
      isItemEqualToValue={(a: Opt, b: Opt) => a.value === b.value}
    >
      <Combobox.Trigger
        className={cn(
          "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-background/60 px-3 text-left text-sm outline-none transition-colors hover:bg-input/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:border-primary/50",
          className,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted-foreground")}>
          <Combobox.Value placeholder={placeholder} />
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform in-data-popup-open:rotate-180" />
      </Combobox.Trigger>

      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className="isolate z-[60]">
          <Combobox.Popup className="flex max-h-[min(var(--available-height),20rem)] w-(--anchor-width) min-w-44 origin-(--transform-origin) flex-col overflow-hidden rounded-xl border border-white/10 bg-popover text-popover-foreground shadow-xl shadow-black/50 duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
            <div className="border-b border-white/[0.06] p-2">
              <label className="flex h-9 items-center gap-2 rounded-lg bg-background/60 px-2.5 ring-1 ring-white/10 focus-within:ring-primary/50">
                <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
                <Combobox.Input placeholder={searchPlaceholder} className="h-full w-full min-w-0 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
              </label>
            </div>
            <Combobox.Empty className="px-3 py-6 text-center text-xs text-muted-foreground empty:hidden">No matches found.</Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto p-1.5 empty:p-0">
              {(o: Opt) => (
                <Combobox.Item
                  key={o.value}
                  value={o}
                  className="relative flex cursor-pointer items-center gap-2 rounded-lg py-2.5 pr-9 pl-3 text-[13px] outline-none select-none data-highlighted:bg-primary/15 data-highlighted:text-foreground data-selected:font-medium"
                >
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  <Combobox.ItemIndicator className="absolute right-3 text-primary">
                    <CheckIcon className="size-4" />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
