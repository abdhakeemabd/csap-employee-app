"use client";

import { useEffect, useRef } from "react";
import "@pqina/flip/dist/flip.min.css";
import { cn } from "@/lib/utils";

type TickInstance = { value: unknown };
type TickLib = { DOM: { create: (el: HTMLElement, options?: { value?: unknown; credits?: false }) => TickInstance; destroy: (el: HTMLElement) => void } };

/**
 * One split-flap tile ("02") driven by the pqina Flip plugin (https://github.com/pqina/flip, MIT).
 * Tick owns the DOM inside the box, so React only renders an empty host and pushes `value` into the instance.
 * The plugin needs `window`, so it is loaded on the client after mount; the tile shows the plain value until then.
 * `variant`: "hero" = 124×104 dashboard tile, "widget" = 60×58 floating-widget tile, "compact" = 46×42 tiny-widget tile,
 * "pop" = 30×27 pop-out window tile.
 */
export function FlipTile({ value, variant = "hero", className }: { value: string; variant?: "hero" | "widget" | "compact" | "pop"; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const tick = useRef<TickInstance | null>(null);
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
    if (tick.current) tick.current.value = value;
  }, [value]);

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    let lib: TickLib | null = null;
    let el: HTMLDivElement | null = null;
    let cancelled = false;
    import("@pqina/flip").then((m) => {
      if (cancelled) return;
      lib = m.default as unknown as TickLib;
      el = document.createElement("div");
      el.className = "tick";
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<span data-view="flip"></span>';
      root.replaceChildren(el);
      tick.current = lib.DOM.create(el, { value: latest.current, credits: false });
    });
    return () => {
      cancelled = true;
      if (lib && el) lib.DOM.destroy(el);
      tick.current = null;
      root.replaceChildren();
    };
  }, []);

  return (
    <div className={cn("csap-flip relative", variant === "hero" ? "csap-flip-hero" : variant === "widget" ? "csap-flip-widget" : cn("csap-flip-widget csap-flip-compact", variant === "pop" && "csap-flip-pop"), className)}>
      <div ref={host} className="absolute inset-0">
        <span className="csap-flip-fallback">{value}</span>
      </div>
      {/* Figma hinge: dark split line and side nubs, drawn over the plugin's card. */}
      <span aria-hidden className="csap-flip-hinge" />
      <span aria-hidden className="csap-flip-nub left-0 -translate-x-1/2" />
      <span aria-hidden className="csap-flip-nub right-0 translate-x-1/2" />
      <span className="sr-only">{value}</span>
    </div>
  );
}
