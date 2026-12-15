"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Laptop, Loader2, LogOut, MonitorSmartphone, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { useChangePassword, useRevokeSession, useSessions } from "@/lib/api/hooks";
import type { Session } from "@/lib/api/types";
import { ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { FormField, Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PasswordInput } from "@/components/shared/password-input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage, ApiError } from "@/lib/api/client";
import { fromNow } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { CardHead, ROW_BTN, SettingGroup, SettingRow } from "./ui";

const RULES = [
  { label: "8+ characters", test: (s: string) => s.length >= 8 },
  { label: "Uppercase letter", test: (s: string) => /[A-Z]/.test(s) },
  { label: "Lowercase letter", test: (s: string) => /[a-z]/.test(s) },
  { label: "Number", test: (s: string) => /\d/.test(s) },
  { label: "Special character", test: (s: string) => /[!@#$%^&*(),.?":{}|<>]/.test(s) },
];

/**
 * /profile/security. Employees have it in Profile › Settings, so they are sent there;
 * managers and admins (no employee profile) keep this page.
 */
export function SecurityView() {
  const { session } = useAuth();
  const router = useRouter();
  const employee = session?.active_role === "EMPLOYEE";
  useEffect(() => {
    if (employee) router.replace("/profile?tab=settings");
  }, [employee, router]);
  if (employee) return null;

  return (
    <div>
      <PageHeader back title="Security" />
      <Surface className="max-w-[927px] p-7">
        <CardHead title="Security" subtitle="Password and signed-in devices" />
        <SecurityRows />
      </Surface>
    </div>
  );
}

/** "Security" settings group: password + active sessions. Shared by Profile › Settings and /profile/security. */
export function SecurityRows({ withPassword = true }: { withPassword?: boolean }) {
  return (
    <div className="space-y-2.5">
      {withPassword && (
        <SettingGroup title="Account">
          <PasswordRow />
        </SettingGroup>
      )}
      <SettingGroup title="Security">
        <SessionsRow />
      </SettingGroup>
    </div>
  );
}

export function PasswordRow() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SettingRow
        icon={KeyRound}
        title="Password"
        subtitle="You'll be signed out and asked to sign in again after changing it"
        action={<button type="button" className={ROW_BTN} onClick={() => setOpen(true)}>Change password</button>}
      />
      <Modal open={open} onOpenChange={setOpen} title="Change password" description="You'll be signed out and asked to sign in again.">
        <ChangePasswordForm />
      </Modal>
    </>
  );
}

function ChangePasswordForm() {
  const m = useChangePassword();
  const { logout } = useAuth();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const valid = RULES.every((r) => r.test(next)) && next === confirm && cur.length > 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setErrors([]);
        m.mutate(
          { current_password: cur, new_password: next, confirm_password: confirm },
          {
            onSuccess: (r) => {
              toast.success(r.message ?? "Password changed.", { description: "Please sign in again with your new password." });
              setCur(""); setNext(""); setConfirm("");
              // Sign out everywhere on this device so the new password is used from now on.
              void logout("password");
            },
            onError: (err) => {
              const body = err instanceof ApiError ? (err.body as { errors?: Record<string, string[]> }) : undefined;
              const list = body?.errors ? Object.values(body.errors).flat() : [];
              setErrors(list.length ? list : [errorMessage(err)]);
            },
          },
        );
      }}
    >
      <FormField label="Current password" required>
        <PasswordInput autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
      </FormField>
      <FormField label="New password" required>
        <PasswordInput autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </FormField>
      <div className="flex flex-wrap gap-1.5">
        {RULES.map((r) => {
          const ok = r.test(next);
          return (
            <span key={r.label} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors", ok ? "bg-teal-300/12 text-teal-300" : "bg-white/5 text-white/55")}>
              {ok ? <Check className="size-3" /> : <X className="size-3" />} {r.label}
            </span>
          );
        })}
      </div>
      <FormField
        label="Confirm new password"
        required
        hint={confirm ? (confirm === next ? <span className="inline-flex items-center gap-1 text-teal-300"><Check className="size-3" /> Passwords match</span> : <span className="text-destructive">Passwords don&apos;t match.</span>) : undefined}
      >
        <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={!!confirm && confirm !== next} />
      </FormField>
      {errors.length > 0 && (
        <ul className="space-y-1 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <Button type="submit" variant="violet" disabled={!valid || m.isPending} className="h-11 w-full text-sm font-semibold">
        {m.isPending && <Loader2 className="animate-spin" />} Update password
      </Button>
    </form>
  );
}

const deviceName = (s: Session) => s.device || [s.browser, s.os].filter(Boolean).join(" on ") || "Unknown device";

/** "Active sessions" row: device summary, a devices list dialog, and "Sign out others". */
export function SessionsRow() {
  const q = useSessions();
  const revoke = useRevokeSession();
  const [open, setOpen] = useState(false);
  const list = q.data ?? [];
  const others = list.filter((s) => !s.is_current);

  const subtitle = q.isLoading
    ? "Loading devices…"
    : q.isError
      ? "Couldn't load your devices"
      : `${list.length} device${list.length === 1 ? "" : "s"}${list.length ? ` · ${list.slice(0, 2).map(deviceName).join(", ")}${list.length > 2 ? "…" : ""}` : ""}`;

  return (
    <>
      <SettingRow
        icon={MonitorSmartphone}
        tone="amber"
        title="Active sessions"
        subtitle={subtitle}
        action={
          <>
            <button type="button" className={ROW_BTN} onClick={() => setOpen(true)}>Devices</button>
            {others.length > 0 && (
              <ConfirmDialog
                title="Sign out other devices?"
                description="Every other device will be signed out. This device stays signed in."
                confirmLabel="Sign out all"
                destructive
                icon={<LogOut />}
                triggerClassName="w-auto rounded-full"
                onConfirm={() =>
                  revoke.mutateAsync("others").then(
                    () => { toast.success("Other devices signed out."); },
                    (e) => { toast.error(errorMessage(e)); throw e; },
                  )
                }
              >
                <span className={ROW_BTN}>Sign out others</span>
              </ConfirmDialog>
            )}
          </>
        }
      />
      <Modal open={open} onOpenChange={setOpen} title="Signed-in devices" description="Sign out of devices you don't recognise.">
        {q.isLoading && <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>}
        {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
        <div className="space-y-2">
          {list.map((s) => {
            const mobile = /android|iphone|ios|mobile/i.test(`${s.device} ${s.os}`);
            const Icon = mobile ? Smartphone : Laptop;
            return (
              <div key={s.id} className={cn("flex items-center gap-3 rounded-2xl border px-3 py-2.5", s.is_current ? "border-violet-400/40 bg-violet-500/10" : "border-white/[0.07] bg-white/[0.035]")}>
                <Icon className="size-4 shrink-0 text-white/55" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">
                    {deviceName(s)}
                    {s.is_current && <span className="ml-2 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white">This device</span>}
                  </p>
                  <p className="truncate text-xs text-white/50">
                    {[s.location, s.ip_address].filter(Boolean).join(" · ")}{s.last_active && ` · active ${fromNow(s.last_active)}`}
                  </p>
                </div>
                {!s.is_current && (
                  <Button variant="ghost" size="icon" aria-label="Sign out this device" className="text-destructive hover:bg-destructive/10" disabled={revoke.isPending} onClick={() => revoke.mutate(s.id, { onSuccess: () => toast.success("Device signed out."), onError: (e) => toast.error(errorMessage(e)) })}>
                    <LogOut className="size-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
