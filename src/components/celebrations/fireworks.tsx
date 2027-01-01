"use client";

import { useEffect, useRef } from "react";

/** CSAP accents: violet, teal, amber, pink, blue. */
const COLORS = ["#a78bfa", "#5eead4", "#fcd34d", "#f9a8d4", "#93c5fd"];
/** Space kept clear of full-screen bursts: about the size of the centred dialog. */
const CARD = { w: 400, h: 440 };
/** Seconds a rocket takes to climb. */
const CLIMB = 0.75;

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string };
/** Climbs from the bottom edge to (x, y), then bursts there. */
type Rocket = { x: number; y: number; drift: number; age: number; color: string };

/**
 * Fireworks filling the (positioned) parent for as long as they are mounted. `fullScreen` adds rockets and
 * bigger bursts. Turning `active` off stops new launches and lets those in the air finish. Draws nothing when reduced motion is on.
 */
export function Fireworks({ active = true, delay = 0, fullScreen = false }: { active?: boolean; delay?: number; fullScreen?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const launching = useRef(active);

  useEffect(() => {
    launching.current = active;
  }, [active]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let w = 0;
    let h = 0;
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);

    let sparks: Spark[] = [];
    let bursts = 0;
    let rockets: Rocket[] = [];
    /** Where the next burst opens: around the dialog on the full screen, beside the year inside the card. */
    const target = () => {
      if (!fullScreen) {
        const side = bursts % 2 ? 0.68 + Math.random() * 0.24 : 0.08 + Math.random() * 0.24;
        return { x: w * side, y: h * (0.16 + Math.random() * 0.34) };
      }
      let x = 0;
      let y = 0;
      for (let i = 0; i < 12; i++) {
        x = w * (0.05 + Math.random() * 0.9);
        y = h * (0.06 + Math.random() * 0.8);
        // Retry spots hidden behind the centred card.
        if (Math.abs(x - w / 2) > CARD.w / 2 || Math.abs(y - h / 2) > CARD.h / 2) break;
      }
      return { x, y };
    };
    const burst = (x: number, y: number, color: string) => {
      const count = fullScreen ? 84 : 64;
      const power = fullScreen ? Math.min(w, h) * (0.32 + Math.random() * 0.24) + 60 : 120 + Math.random() * 60;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const speed = power * (i % 2 ? 1 : 0.58) * (0.9 + Math.random() * 0.2);
        const life = (fullScreen ? 1.5 : 1.1) + Math.random() * 0.6;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life, color: i % 7 ? color : "#ffffff" });
      }
    };
    const launch = () => {
      const { x, y } = target();
      const color = COLORS[bursts % COLORS.length];
      if (fullScreen) rockets.push({ x, y, drift: (Math.random() - 0.5) * 80, age: 0, color });
      else burst(x, y, color);
      bursts++;
    };

    let raf = 0;
    let start = 0;
    let last = 0;
    let next = delay;
    const frame = (t: number) => {
      start ||= t;
      const dt = Math.min((t - (last || t)) / 1000, 0.05);
      last = t;
      const elapsed = t - start;
      if (launching.current && elapsed >= next) {
        // Open with a volley, then keep a steady pace.
        const volley = fullScreen && bursts === 0 ? 4 : 1;
        for (let i = 0; i < volley; i++) launch();
        next = elapsed + 320 + Math.random() * 380;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
      // Overlapping sparks add up, so each burst starts with a bright core.
      ctx.globalCompositeOperation = "lighter";
      rockets = rockets.filter((r) => {
        r.age += dt;
        const at = (p: number) => {
          const rise = 1 - (1 - Math.max(p, 0)) ** 2;
          return [r.x + r.drift * (1 - rise), h + (r.y - h) * rise] as const;
        };
        const p = r.age / CLIMB;
        if (p >= 1) {
          burst(r.x, r.y, r.color);
          return false;
        }
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = r.color;
        ctx.beginPath();
        ctx.moveTo(...at(p - 0.09));
        ctx.lineTo(...at(p));
        ctx.stroke();
        return true;
      });
      const drag = Math.exp(-1.7 * dt);
      sparks = sparks.filter((s) => (s.age += dt) < s.life);
      for (const s of sparks) {
        s.vx *= drag;
        s.vy = s.vy * drag + 38 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.globalAlpha = (1 - s.age / s.life) ** 0.8;
        ctx.strokeStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.x - s.vx * 0.16, s.y - s.vy * 0.16);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      if (launching.current || rockets.length || sparks.length) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [delay, fullScreen]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
