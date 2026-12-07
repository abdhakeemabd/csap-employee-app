"use client";

import { LogOut } from "lucide-react";
import { ConfirmDialog } from "./confirm-dialog";

export function LogoutDialog({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => unknown }) {
  return (
    <ConfirmDialog
      title="Are you sure?"
      description="Once logged out, you'll need to log in again to access your account."
      confirmLabel="Log out"
      destructive
      icon={<LogOut />}
      onConfirm={onConfirm}
    >
      {children}
    </ConfirmDialog>
  );
}
