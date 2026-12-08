"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { get, post, setActiveBranch, setUnauthorizedHandler, TOKEN_COOKIE } from "@/lib/api/client";
import type { AppSession, Role } from "@/lib/api/types";
import { homeFor } from "@/lib/roles";
import { currentPath, loginUrl } from "@/lib/redirect";

const SESSION_KEY = "csap_session";

type AuthCtx = {
  session: AppSession | null;
  employeeId: number | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<AppSession>;
  /** `reason` is shown on the login page (e.g. "password" after a password change). */
  logout: (reason?: "password") => Promise<void>;
  /** Branch managers: move between the employee and manager views (and between assigned branches). */
  switchRole: (role: Exclude<Role, "COMPANY">, branchId?: number) => Promise<void>;
};

/** Manager calls must name the branch; other roles send no branch header. */
function applyBranch(s: AppSession | null) {
  setActiveBranch(s?.active_role === "BRANCH" ? (s.active_branch?.id ?? null) : null);
}

const Ctx = createContext<AuthCtx | null>(null);

function readSession(): AppSession | null {
  if (typeof window === "undefined") return null;
  if (!Cookies.get(TOKEN_COOKIE)) return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AppSession) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [session, setSession] = useState<AppSession | null>(null);
  const [ready, setReady] = useState(false);
  // While logging out on purpose, a 401 from the logout call must not show "session expired".
  const leaving = useRef(false);

  const clear = useCallback(() => {
    Cookies.remove(TOKEN_COOKIE, { path: "/" });
    localStorage.removeItem(SESSION_KEY);
    setActiveBranch(null);
    setSession(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    // Restore from storage after mount; storage is not available during SSR.
    const s = readSession();
    applyBranch(s);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(s);
    setReady(true);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (leaving.current) return;
      clear();
      router.replace(loginUrl(currentPath(), { expired: "1" }));
    });
  }, [clear, router]);

  const login = useCallback(async (username: string, password: string) => {
    const s = await post<AppSession>("/user/app-login/", { username: username.trim(), password });
    if (s.user_type !== "EMPLOYEE" && s.user_type !== "COMPANY") {
      // The ERP refuses other account types here too; keep the message friendly.
      throw new Error("This account can't sign in to the app. Use the CSAP website instead.");
    }
    Cookies.set(TOKEN_COOKIE, s.token, { path: "/", sameSite: "lax", expires: 30, secure: location.protocol === "https:" });
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    qc.clear();
    applyBranch(s);
    setSession(s);
    return s;
  }, [qc]);

  const switchRole = useCallback(async (role: Exclude<Role, "COMPANY">, branchId?: number) => {
    const next = await post<AppSession>("/user/switch-account/", { target_role: role, ...(branchId ? { branch_id: branchId } : {}) });
    // The ERP keeps the same token; keep the cookie as is and swap the stored session.
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    qc.clear();
    applyBranch(next);
    setSession(next);
    router.replace(homeFor(next));
  }, [qc, router]);

  const logout = useCallback(async (reason?: "password") => {
    leaving.current = true;
    await get("/user/logout/").catch(() => undefined);
    clear();
    router.replace(reason ? `/login?reason=${reason}` : "/login");
    setTimeout(() => { leaving.current = false; }, 1500);
  }, [clear, router]);

  const value = useMemo<AuthCtx>(
    () => ({ session, employeeId: session?.session_data.employee_id ?? null, ready, login, logout, switchRole }),
    [session, ready, login, logout, switchRole],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
