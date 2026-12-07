"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { get, post, setUnauthorizedHandler, TOKEN_COOKIE } from "@/lib/api/client";
import type { AppSession } from "@/lib/api/types";
import { currentPath, loginUrl } from "@/lib/redirect";

const SESSION_KEY = "csap_session";

type AuthCtx = {
  session: AppSession | null;
  employeeId: number | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<AppSession>;
  /** `reason` is shown on the login page (e.g. "password" after a password change). */
  logout: (reason?: "password") => Promise<void>;
};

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
    setSession(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    // Restore from storage after mount; storage is not available during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(readSession());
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
    if (s.user_type !== "EMPLOYEE") {
      // Company admins use the administrator website; this portal is for employees.
      Cookies.set(TOKEN_COOKIE, s.token, { path: "/", sameSite: "lax" });
      await get("/user/logout/").catch(() => undefined);
      Cookies.remove(TOKEN_COOKIE, { path: "/" });
      throw new Error("This portal is for employees. Company admins should use the CSAP administrator website.");
    }
    Cookies.set(TOKEN_COOKIE, s.token, { path: "/", sameSite: "lax", expires: 30, secure: location.protocol === "https:" });
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    qc.clear();
    setSession(s);
    return s;
  }, [qc]);

  const logout = useCallback(async (reason?: "password") => {
    leaving.current = true;
    await get("/user/logout/").catch(() => undefined);
    clear();
    router.replace(reason ? `/login?reason=${reason}` : "/login");
    setTimeout(() => { leaving.current = false; }, 1500);
  }, [clear, router]);

  const value = useMemo<AuthCtx>(
    () => ({ session, employeeId: session?.session_data.employee_id ?? null, ready, login, logout }),
    [session, ready, login, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
