"use client";

import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, Share, SquarePlus, WifiOff, X } from "lucide-react";
import { useOnline, usePwa } from "@/lib/pwa";
import { Modal } from "@/components/shared/modal";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "csap.install.dismissed";
const DISMISS_DAYS = 14;

function readDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return Date.now() - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

/** Thin bar under the top bar while the device has no connection. */
export function OfflineBanner() {
  const online = useOnline();
  return (
    <AnimatePresence>
      {!online && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
          role="status"
        >
          <p className="flex items-center justify-center gap-2 bg-warning/15 px-4 py-1.5 text-xs font-medium text-orange-200">
            <WifiOff className="size-3.5" /> You&apos;re offline — showing saved pages. Changes need a connection.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Dismissible "Install the app" card for phones (above the bottom nav). */
export function InstallBanner() {
  const { canInstall, isIos, standalone, install } = usePwa();
  const stored = useSyncExternalStore(() => () => {}, readDismissed, () => true);
  const [dismissed, setDismissed] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const show = !standalone && !stored && !dismissed && (canInstall || isIos);

  const close = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
    setDismissed(true);
  };

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ delay: 1.2, duration: 0.3 }}
            className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 lg:hidden"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#1a1524]/95 p-3 shadow-2xl shadow-black/50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/icon-192.png" alt="" className="size-10 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">Install CSAPSUITE</p>
                <p className="truncate text-[11px] text-muted-foreground">Faster, full screen, works offline</p>
              </div>
              <button
                type="button"
                onClick={async () => (isIos && !canInstall ? setIosHelp(true) : (await install()) && close())}
                className="h-8 shrink-0 rounded-full bg-primary px-3.5 text-xs font-semibold text-white"
              >
                Install
              </button>
              <button type="button" onClick={close} aria-label="Not now" className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-white/[0.06]">
                <X className="size-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <IosInstallHelp open={iosHelp} onOpenChange={setIosHelp} />
    </>
  );
}

/** Row for the Profile page; hidden once installed or where install isn't possible. */
export function InstallAppItem({ className }: { className?: string }) {
  const { canInstall, isIos, standalone, install } = usePwa();
  const [iosHelp, setIosHelp] = useState(false);
  if (standalone || (!canInstall && !isIos)) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => (canInstall ? install() : setIosHelp(true))}
        className={cn("flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.03]", className)}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-violet-300"><Download className="size-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold">Install app</span>
          <span className="block text-xs text-muted-foreground">Add CSAPSUITE to your home screen or desktop</span>
        </span>
      </button>
      <IosInstallHelp open={iosHelp} onOpenChange={setIosHelp} />
    </>
  );
}

function IosInstallHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const steps = [
    { icon: Share, text: <>Tap the <b>Share</b> button in Safari&apos;s toolbar</> },
    { icon: SquarePlus, text: <>Choose <b>Add to Home Screen</b></> },
    { icon: Download, text: <>Tap <b>Add</b> — CSAPSUITE opens full screen like an app</> },
  ];
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Install on iPhone or iPad" description="Safari installs web apps from the Share menu.">
      <ol className="space-y-2.5">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 text-[13px]">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-violet-300"><s.icon className="size-4" /></span>
            <span><span className="mr-1 text-muted-foreground">{i + 1}.</span>{s.text}</span>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
