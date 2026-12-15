"use client";

import { useEffect, useState } from "react";

/**
 * Current time (ms), re-rendering once per second exactly when a seconds counter anchored at `anchor` ticks over.
 *
 * Live timers here are `total_worked_seconds + (now - fetchedAt) / 1000`, so their seconds roll over at
 * `fetchedAt + k·1000`, not on the wall-clock second. A plain `setInterval(…, 1000)` fires at an arbitrary
 * phase and drifts, so the displayed second lags by up to 1s and now and then skips or repeats a number.
 * Here every tick is scheduled for the next `anchor + k·1000` boundary (plus a few ms of slack).
 *
 * `initial`: value (or lazy initialiser, e.g. `Date.now`) before the first tick; 0 keeps server and client markup identical.
 * `host`: window whose timers drive the tick (e.g. a visible pop-out while this tab is hidden and throttled).
 */
export function useSecondTick(anchor = 0, initial: number | (() => number) = 0, host?: Window | null) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const w = host ?? window;
    let timer: number;
    const tick = () => {
      const n = Date.now();
      setNow(n);
      const phase = (((n - anchor) % 1000) + 1000) % 1000;
      timer = w.setTimeout(tick, 1000 - phase + 8);
    };
    timer = w.setTimeout(tick, 0);
    return () => w.clearTimeout(timer);
  }, [anchor, host]);
  return now;
}
