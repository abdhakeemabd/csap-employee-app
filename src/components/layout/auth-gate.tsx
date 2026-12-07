"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { useAuth } from "@/lib/auth";
import { TOKEN_COOKIE } from "@/lib/api/client";
import { currentPath, loginUrl } from "@/lib/redirect";
import { Logo } from "@/components/shared/logo";

/** Client-side guard: waits for the stored session, bounces to /login without one. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && !session) {
      // A cookie without a stored session would make the proxy bounce /login back here forever.
      Cookies.remove(TOKEN_COOKIE, { path: "/" });
      router.replace(loginUrl(currentPath()));
    }
  }, [ready, session, router]);

  if (!ready || !session) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="animate-pulse"><Logo /></div>
      </div>
    );
  }
  return <>{children}</>;
}
