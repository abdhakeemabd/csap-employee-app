"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { useAuth } from "@/lib/auth";
import { TOKEN_COOKIE } from "@/lib/api/client";
import { currentPath, loginUrl } from "@/lib/redirect";
import { Splash } from "@/components/shared/splash";
import { canOpen, homeFor } from "@/lib/roles";

/** Client-side guard: waits for the stored session, bounces to /login without one. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !!session && canOpen(session, pathname);
  useEffect(() => {
    if (ready && !session) {
      // A cookie without a stored session would make the proxy bounce /login back here forever.
      Cookies.remove(TOKEN_COOKIE, { path: "/" });
      router.replace(loginUrl(currentPath()));
    } else if (ready && session && !allowed) {
      // Another role's page (e.g. an old bookmark after switching views): go to this role's home.
      router.replace(homeFor(session));
    }
  }, [ready, session, allowed, router]);

  if (!ready || !session || !allowed) {
    return <Splash />;
  }
  return <>{children}</>;
}
