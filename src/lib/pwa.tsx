"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

type Pwa = {
  /** Chrome / Edge / Android offered an install prompt. */
  canInstall: boolean;
  /** iPhone / iPad Safari: install is manual (Share → Add to Home Screen). */
  isIos: boolean;
  /** Already running as the installed app. */
  standalone: boolean;
  install: () => Promise<boolean>;
};

const Ctx = createContext<Pwa>({ canInstall: false, isIos: false, standalone: false, install: async () => false });
export const usePwa = () => useContext(Ctx);

const noop = () => () => {};
function useClient<T>(get: () => T, server: T) {
  return useSyncExternalStore(noop, get, () => server);
}

/** Registers /sw.js in production, offers updates and the install prompt. */
export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const isIos = useClient(() => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), false);
  const standaloneMq = useClient(
    () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    false,
  );
  const standalone = standaloneMq || installed;

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPrompt(null);
      setInstalled(true);
      toast.success("CSAPSUITE installed — open it from your home screen.");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // In development a cached worker fights hot reload: remove any left over.
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
      return;
    }
    let reloading = false;
    const onController = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onController);

    const offerUpdate = (worker: ServiceWorker) =>
      toast("A new version of CSAPSUITE is ready", {
        id: "sw-update",
        duration: Infinity,
        action: { label: "Reload", onClick: () => worker.postMessage("SKIP_WAITING") },
      });

    let timer: ReturnType<typeof setInterval> | undefined;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const next = reg.installing;
          next?.addEventListener("statechange", () => {
            // Only an update when a worker already controls the page (not the first install).
            if (next.state === "installed" && navigator.serviceWorker.controller) offerUpdate(next);
          });
        });
        // Long-lived installed apps: look for a new version every 30 minutes and when refocused.
        timer = setInterval(() => reg.update().catch(() => {}), 30 * 60_000);
        document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && reg.update().catch(() => {}));
      })
      .catch(() => {});
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onController);
      clearInterval(timer);
    };
  }, []);

  const install = useCallback(async () => {
    if (!prompt) return false;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setPrompt(null);
    return outcome === "accepted";
  }, [prompt]);

  const value = useMemo(() => ({ canInstall: !!prompt && !standalone, isIos, standalone, install }), [prompt, standalone, isIos, install]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}
