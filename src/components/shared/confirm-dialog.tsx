"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  /** Trigger content. Leave out and pass `open`/`onOpenChange` to open the dialog from code. */
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: React.ReactNode;
  destructive?: boolean;
  onConfirm: () => unknown | Promise<unknown>;
  triggerClassName?: string;
  /** Extra form content shown between the description and the buttons. */
  body?: React.ReactNode;
  confirmDisabled?: boolean;
};

export function ConfirmDialog({
  children, title, description, confirmLabel = "Continue", cancelLabel = "Cancel", icon,
  destructive, onConfirm, triggerClassName, body, confirmDisabled, open: openProp, onOpenChange,
}: Props) {
  const [openState, setOpenState] = useState(false);
  const [busy, setBusy] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (o: boolean) => {
    if (busy && !o) return; // don't close mid-request
    if (openProp === undefined) setOpenState(o);
    onOpenChange?.(o);
  };
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {children !== undefined && (
        <AlertDialogTrigger className={cn("w-full cursor-pointer text-left outline-none", triggerClassName)}>
          {children}
        </AlertDialogTrigger>
      )}
      <AlertDialogContent className="rounded-2xl border border-white/10 bg-popover p-5 sm:max-w-sm">
        <AlertDialogHeader>
          {icon && (
            <AlertDialogMedia className={cn("size-10 rounded-xl", destructive ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary")}>
              {icon}
            </AlertDialogMedia>
          )}
          <AlertDialogTitle className="text-base font-semibold">{title}</AlertDialogTitle>
          {description && <AlertDialogDescription className="text-xs sm:text-sm">{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {body}
        <AlertDialogFooter className="-mx-5 -mb-5 rounded-b-2xl border-white/5 bg-white/[0.02] px-5 py-3">
          <AlertDialogCancel className="h-9 rounded-lg px-4" disabled={busy}>{cancelLabel}</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            className={cn("h-9 rounded-lg px-4", destructive && "bg-destructive text-white hover:bg-destructive/85")}
            disabled={busy || confirmDisabled}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                setOpen(false);
              } catch {
                /* caller shows the error toast; keep dialog open */
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
