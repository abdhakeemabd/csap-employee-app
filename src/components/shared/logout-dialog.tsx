"use client";

import { LogOut } from "lucide-react";
import { ConfirmDialog } from "./confirm-dialog";

type Props = {
  children?: React.ReactNode;
  onConfirm: () => unknown;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function LogoutDialog({ children, onConfirm, open, onOpenChange }: Props) {
  return (
    <ConfirmDialog
      title="Are you sure?"
      description="Once logged out, you'll need to log in again to access your account."
      confirmLabel="Log out"
      destructive
      icon={<LogOut />}
      onConfirm={onConfirm}
      open={open}
      onOpenChange={onOpenChange}
    >
      {children}
    </ConfirmDialog>
  );
}
