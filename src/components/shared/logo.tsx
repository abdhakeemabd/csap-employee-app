import Image from "next/image";

/** CSAPSUITE brand mark (icon + white wordmark for the dark UI). */
export function Logo({ compact = false, subtitle = "Employee Portal" }: { compact?: boolean; subtitle?: string | null }) {
  return (
    <span className="flex items-center gap-2.5">
      <Image src="/brand/icon.webp" alt="CSAPSUITE" width={40} height={40} priority className={compact ? "size-8 rounded-lg shadow-md shadow-primary/30" : "size-9 rounded-xl shadow-lg shadow-primary/30"} />
      {!compact && (
        <span className="leading-tight">
          <Image src="/brand/logo-white.png" alt="CSAPSUITE" width={194} height={59} priority className="h-5 w-auto" />
          {subtitle && <span className="mt-0.5 block text-[10px] text-muted-foreground">{subtitle}</span>}
        </span>
      )}
    </span>
  );
}
