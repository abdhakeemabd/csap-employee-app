"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

/** Bottom sheet on phones, centred dialog from `sm` up. */
export function Modal({ open, onOpenChange, title, description, children, className }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[92dvh] gap-0 overflow-y-auto border border-white/10 bg-popover p-0 shadow-2xl shadow-black/70",
          // phone: sheet anchored to the bottom
          "top-auto bottom-0 left-0 max-w-none translate-x-0 translate-y-0 rounded-t-2xl rounded-b-none data-open:slide-in-from-bottom data-closed:slide-out-to-bottom data-open:zoom-in-100 data-closed:zoom-out-100",
          // tablet/desktop: centred card
          "sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:data-open:slide-in-from-bottom-0 sm:data-open:zoom-in-95",
          className,
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        <DialogHeader className="px-5 pt-4 pb-1 text-center sm:pt-5">
          <DialogTitle className="text-base font-semibold sm:text-lg">{title}</DialogTitle>
          {description && <DialogDescription className="text-xs sm:text-sm">{description}</DialogDescription>}
        </DialogHeader>
        <div className="px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)]">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export function FormField({ label, required, children, hint, className }: { label: string; required?: boolean; children: React.ReactNode; hint?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label className="mb-2 block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export const inputCls = "h-10 rounded-xl border-white/10 bg-background/60 px-3 text-sm";
