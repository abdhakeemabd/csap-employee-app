"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { canOpen, homeFor, ROLE_HOME } from "@/lib/roles";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { prefetchDashboard } from "@/lib/api/hooks";
import { errorMessage, SESSION_EXPIRED } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { safeNext } from "@/lib/redirect";

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = !!params.get("expired");

  // Expired session: a toast (same id as the one raised on the 401, so it shows once), not an inline error.
  useEffect(() => {
    if (expired) toast.error(SESSION_EXPIRED, { id: "session-expired" });
  }, [expired]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return setError("Enter your username and password.");
    setBusy(true);
    setError(null);
    try {
      const s = await login(username, password);
      const next = safeNext(params.get("next"));
      const target = next && canOpen(s, next) ? next : homeFor(s);
      router.replace(target);
      // Start the dashboard's key calls alongside the page load instead of after it mounts.
      if (target === ROLE_HOME.EMPLOYEE) prefetchDashboard(qc);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <span className="inline-block rounded-full bg-[rgba(149,0,246,0.12)] px-3 py-1 text-[11px] font-medium tracking-wide text-[#DBC3EB] uppercase ring-1 ring-[#9810FA]/25">Employee Portal</span>
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-[2rem] leading-tight font-bold sm:text-4xl">Welcome Back</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in with your CSAPSUITE employee account.</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <Field label="Username" icon={<User />}>
          <Input
            autoComplete="username"
            autoFocus
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-12 rounded-2xl border-white/10 bg-white/[0.04] pl-11 focus-visible:border-[#9810FA]/60 text-[15px]"
          />
        </Field>
        <Field label="Password" icon={<Lock />}>
          <Input
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 rounded-2xl border-white/10 bg-white/[0.04] px-11 focus-visible:border-[#9810FA]/60 text-[15px]"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </Field>

        {!error && params.get("reason") === "password" && (
          <p role="status" className="rounded-xl border border-success/25 bg-success/10 px-3 py-2.5 text-sm text-success">
            Password changed. Sign in with your new password.
          </p>
        )}
        <AnimatePresence>
          {error && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              role="alert"
              className="rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        <Button
          type="submit"
          disabled={busy}
          className="group h-12 w-full rounded-full bg-gradient-to-r from-[#7d2ae8] to-[#a855f7] text-[15px] font-semibold text-white shadow-lg shadow-[#7d2ae8]/35 hover:opacity-95"
        >
          {busy ? <Loader2 className="animate-spin" /> : null}
          {busy ? "Signing in…" : "Sign in"}
          {!busy && <ArrowRight className="transition-transform group-hover:translate-x-1" />}
        </Button>
      </form>
      <p className="mt-8 text-center text-xs text-muted-foreground">
        Forgot your password? Ask your HR or branch admin to reset it.
      </p>
    </motion.div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{label}</Label>
      <div className={cn("relative", "[&>svg]:pointer-events-none")}>
        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground [&_svg]:size-4">{icon}</span>
        {children}
      </div>
    </div>
  );
}
