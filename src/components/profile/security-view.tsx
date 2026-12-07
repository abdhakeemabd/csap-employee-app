"use client";

import { useState } from "react";
import { Check, KeyRound, Laptop, Loader2, LogOut, MonitorSmartphone, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { useChangePassword, useRevokeSession, useSessions } from "@/lib/api/hooks";
import { ErrorState, PageHeader, Surface } from "@/components/shared/page";
import { FormField } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage, ApiError } from "@/lib/api/client";
import { fromNow } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PasswordInput } from "@/components/shared/password-input";
import { useAuth } from "@/lib/auth";

const RULES = [
  { label: "8+ characters", test: (s: string) => s.length >= 8 },
  { label: "Uppercase letter", test: (s: string) => /[A-Z]/.test(s) },
  { label: "Lowercase letter", test: (s: string) => /[a-z]/.test(s) },
  { label: "Number", test: (s: string) => /\d/.test(s) },
  { label: "Special character", test: (s: string) => /[!@#$%^&*(),.?":{}|<>]/.test(s) },
];

export function SecurityView() {
  return (
    <div>
      <PageHeader back="/profile" title="Security" subtitle="Keep your account safe" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <ChangePassword />
        <Sessions />
      </div>
    </div>
  );
}

function ChangePassword() {
  const m = useChangePassword();
  const { logout } = useAuth();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const valid = RULES.every((r) => r.test(next)) && next === confirm && cur.length > 0;

  return (
    <Surface className="p-4 sm:p-5">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-violet-300"><KeyRound className="size-4" /></span>
        <div>
          <h2 className="text-[15px] font-semibold">Change password</h2>
          <p className="text-xs text-muted-foreground">You&apos;ll be signed out and asked to sign in again.</p>
        </div>
      </div>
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
              <span key={r.label} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors", ok ? "bg-success/15 text-success" : "bg-white/5 text-muted-foreground")}>
                {ok ? <Check className="size-3" /> : <X className="size-3" />} {r.label}
              </span>
            );
          })}
        </div>
        <FormField
          label="Confirm new password"
          required
          hint={confirm ? (confirm === next ? <span className="inline-flex items-center gap-1 text-success"><Check className="size-3" /> Passwords match</span> : <span className="text-destructive">Passwords don&apos;t match.</span>) : undefined}
        >
          <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={!!confirm && confirm !== next} />
        </FormField>
        {errors.length > 0 && (
          <ul className="space-y-1 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        <Button type="submit" disabled={!valid || m.isPending} className="h-10 w-full rounded-xl bg-gradient-to-r from-primary to-violet-500 text-sm font-semibold">
          {m.isPending && <Loader2 className="animate-spin" />} Update password
        </Button>
      </form>
    </Surface>
  );
}

function Sessions() {
  const q = useSessions();
  const revoke = useRevokeSession();
  const others = q.data?.filter((s) => !s.is_current) ?? [];

  return (
    <Surface className="p-4 sm:p-5">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-info/15 text-info"><MonitorSmartphone className="size-4" /></span>
        <div className="flex-1">
          <h2 className="text-[15px] font-semibold">Signed-in devices</h2>
          <p className="text-xs text-muted-foreground">Sign out of devices you don&apos;t recognise.</p>
        </div>
      </div>
      {q.isLoading && <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      <div className="space-y-2">
        {q.data?.map((s) => {
          const mobile = /android|iphone|ios|mobile/i.test(`${s.device} ${s.os}`);
          const Icon = mobile ? Smartphone : Laptop;
          return (
            <div key={s.id} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5", s.is_current ? "border-primary/40 bg-primary/10" : "border-white/[0.06] bg-white/[0.02]")}>
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">
                  {s.device || [s.browser, s.os].filter(Boolean).join(" · ") || "Unknown device"}
                  {s.is_current && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">This device</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {[s.location, s.ip_address].filter(Boolean).join(" · ")}{s.last_active && ` · active ${fromNow(s.last_active)}`}
                </p>
              </div>
              {!s.is_current && (
                <Button variant="ghost" size="icon" aria-label="Sign out this device" className="text-destructive hover:bg-destructive/10" disabled={revoke.isPending} onClick={() => revoke.mutate(s.id, { onSuccess: () => toast.success("Device signed out.") })}>
                  <LogOut className="size-4" />
                </Button>
              )}
            </div>
          );
        })}
      </div>
      {others.length > 0 && (
        <div className="mt-4">
          <ConfirmDialog
            title="Sign out other devices?"
            description="Every other device will be signed out. This device stays signed in."
            confirmLabel="Sign out all"
            destructive
            icon={<LogOut />}
            onConfirm={() =>
              revoke.mutateAsync("others").then(
                () => { toast.success("Other devices signed out."); },
                (e) => { toast.error(errorMessage(e)); throw e; },
              )
            }
          >
            <span className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 py-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10">
              <LogOut className="size-4" /> Sign out all other devices
            </span>
          </ConfirmDialog>
        </div>
      )}
    </Surface>
  );
}
