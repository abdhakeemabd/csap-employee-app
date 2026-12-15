"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Current time rounded down to `step` ms, ticking every `step`. 0 during SSR so markup hydrates cleanly. */
export function useNow(step = 1000) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const t = setInterval(cb, step);
      return () => clearInterval(t);
    },
    [step],
  );
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / step) * step,
    () => 0,
  );
}
