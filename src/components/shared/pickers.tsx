"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { format, parse } from "date-fns";
import { CalendarDays, Clock3, FileText, ImageIcon, UploadCloud, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Modal } from "./modal";
import { MonthGrid } from "./month-grid";
import { cn } from "@/lib/utils";

/** Looks like an input; the whole box is the click target. */
const fieldCls =
  "flex h-10 w-full items-center gap-2 rounded-xl border border-white/10 bg-background/60 px-3 text-left text-sm transition-colors outline-none hover:border-white/20 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/30 data-popup-open:border-primary";

const toDay = (v?: string | null) => (v ? parse(v, "yyyy-MM-dd", new Date()) : null);

/* ---------------- date ---------------- */
export function DateField({
  value, onChange, min, max, placeholder = "Select date",
}: { value: string; onChange: (v: string) => void; min?: string; max?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const selected = toDay(value);
  const [month, setMonth] = useState<Date>(() => selected ?? new Date());
  const popup = useRef<HTMLDivElement>(null);

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setMonth(selected ?? new Date());
      }}
    >
      <PopoverTrigger className={fieldCls}>
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted-foreground")}>{selected ? format(selected, "dd MMM yyyy") : placeholder}</span>
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        ref={popup}
        // APG date picker: opening puts focus on the selected date (or today), ready for arrow keys.
        initialFocus={() => popup.current?.querySelector<HTMLElement>('[data-day][tabindex="0"]') ?? true}
        align="start"
        sideOffset={6}
        className="w-[19rem] rounded-2xl border border-white/10 bg-popover p-3 shadow-2xl shadow-black/60">
        <MonthGrid
          month={month}
          onMonthChange={setMonth}
          selected={selected}
          min={toDay(min)}
          max={toDay(max)}
          onSelect={(d) => {
            onChange(format(d, "yyyy-MM-dd"));
            setOpen(false);
          }}
        />
        <div className="mt-2 flex justify-between border-t border-white/[0.06] pt-2">
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-xs font-medium text-violet-300 hover:bg-white/[0.05]"
            onClick={() => {
              const t = format(new Date(), "yyyy-MM-dd");
              if ((!min || t >= min) && (!max || t <= max)) { onChange(t); setOpen(false); }
            }}
          >
            Today
          </button>
          <button type="button" className="rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-white/[0.05]" onClick={() => setOpen(false)}>Close</button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ---------------- time (Material-style dial, 12-hour with AM/PM) ---------------- */
function splitTime(v: string) {
  const [h24, m] = (v || format(new Date(), "HH:mm")).split(":").map(Number);
  return { h: h24 % 12 || 12, m: m || 0, pm: h24 >= 12 };
}
const to24 = (h: number, m: number, pm: boolean) => `${String((h % 12) + (pm ? 12 : 0)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
const pad2 = (n: number) => String(n).padStart(2, "0");

/** Trigger shows "9:30" with an AM/PM tag; the dial opens in a modal. */
export function TimeField({
  value, onChange, placeholder = "Select time", title = "Select Time", onClear,
}: { value: string; onChange: (v: string) => void; placeholder?: string; title?: string; onClear?: () => void }) {
  const [open, setOpen] = useState(false);
  const t = value ? splitTime(value) : null;
  return (
    <>
      <div className="relative">
        <button type="button" className={fieldCls} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t ? `${title}: ${t.h}:${pad2(t.m)} ${t.pm ? "PM" : "AM"}` : title}>
          {t ? (
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="font-medium tabular">{t.h}:{pad2(t.m)}</span>
              <span className={cn("rounded-md px-1.5 py-px text-[10px] leading-4 font-semibold tracking-wide", t.pm ? "bg-indigo-400/15 text-indigo-200" : "bg-amber-300/15 text-amber-200")}>
                {t.pm ? "PM" : "AM"}
              </span>
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{placeholder}</span>
          )}
          {!(onClear && value) && <Clock3 className="size-4 shrink-0 text-muted-foreground" />}
        </button>
        {onClear && value && (
          <button type="button" aria-label="Clear time" onClick={onClear} className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <Modal open={open} onOpenChange={setOpen} title={title} className="sm:max-w-sm">
        <ClockPicker value={value} onCancel={() => setOpen(false)} onConfirm={(v) => { onChange(v); setOpen(false); }} />
      </Modal>
    </>
  );
}

const DIAL = 248;
const C = DIAL / 2;
const R = 96;
const HOUR_NUMS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTE_NUMS = Array.from({ length: 12 }, (_, i) => i * 5);
/** Server and browser trig can differ in the last digits; rounding keeps hydration clean. */
const round2 = (n: number) => Math.round(n * 100) / 100;

function ClockPicker({ value, onConfirm, onCancel }: { value: string; onConfirm: (v: string) => void; onCancel: () => void }) {
  const init = splitTime(value);
  const [h, setH] = useState(init.h);
  const [m, setM] = useState(init.m);
  const [pm, setPm] = useState(init.pm);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const [drag, setDrag] = useState(false);
  const dial = useRef<HTMLDivElement>(null);
  // Digits typed on the keyboard ("9", "30"…): hour first, then minutes.
  const typed = useRef("");

  const deg = mode === "hour" ? (h % 12) * 30 : m * 6;
  const onNumber = mode === "hour" || m % 5 === 0;

  function pick(clientX: number, clientY: number, finish: boolean) {
    const r = dial.current?.getBoundingClientRect();
    if (!r) return;
    let a = Math.atan2(clientX - (r.left + r.width / 2), -(clientY - (r.top + r.height / 2)));
    if (a < 0) a += Math.PI * 2;
    if (mode === "hour") {
      setH(Math.round((a / (Math.PI * 2)) * 12) % 12 || 12);
      if (finish) setTimeout(() => setMode("minute"), 180);
    } else {
      setM(Math.round((a / (Math.PI * 2)) * 60) % 60);
    }
  }

  function setNow() {
    const n = splitTime(format(new Date(), "HH:mm"));
    setH(n.h); setM(n.m); setPm(n.pm); setMode("minute");
  }

  function onKey(e: React.KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "p") { setPm(k === "p"); return; }
    if (k === "enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); onConfirm(to24(h, m, pm)); return; }
    if (!/^\d$/.test(k)) return;
    e.preventDefault();
    const next = typed.current + k;
    if (mode === "hour") {
      const n = Number(next);
      if (next.length === 2 && n > 12) {
        // "1" then "5": the hour was 1 and the 5 starts the minutes.
        setMode("minute"); setM(Number(k)); typed.current = k;
        return;
      }
      if (n >= 1 && n <= 12) setH(n);
      // "1" may still become 10-12; anything else is a full hour.
      if (next.length >= 2 || n > 1) { typed.current = ""; setMode("minute"); } else typed.current = next;
    } else {
      const n = Number(next);
      if (n <= 59) setM(n);
      typed.current = next.length >= 2 || n > 5 ? "" : next;
    }
  }

  const tile = (active: boolean) =>
    cn(
      "grid h-[72px] w-[84px] place-items-center rounded-2xl text-[44px] leading-none font-semibold tabular transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
      active ? "bg-primary/20 text-violet-100 ring-2 ring-primary/60" : "bg-white/[0.05] text-white/75 hover:bg-white/[0.08]",
    );

  return (
    <div className="select-none" onKeyDown={onKey}>
      {/* readout: hour · minute · AM/PM */}
      <div className="flex items-start justify-center gap-2">
        <div className="flex flex-col items-center gap-1.5">
          <button type="button" className={tile(mode === "hour")} onClick={() => { typed.current = ""; setMode("hour"); }} aria-label={`Hour ${h}`} aria-pressed={mode === "hour"}>
            {pad2(h)}
          </button>
          <span className="text-[11px] text-muted-foreground">Hour</span>
        </div>
        <span className="grid h-[72px] place-items-center text-[40px] leading-none font-semibold text-white/40">:</span>
        <div className="flex flex-col items-center gap-1.5">
          <button type="button" className={tile(mode === "minute")} onClick={() => { typed.current = ""; setMode("minute"); }} aria-label={`Minute ${m}`} aria-pressed={mode === "minute"}>
            {pad2(m)}
          </button>
          <span className="text-[11px] text-muted-foreground">Minute</span>
        </div>
        <div role="radiogroup" aria-label="AM or PM" className="ml-1 flex h-[72px] w-[58px] flex-col overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03]">
          {(["AM", "PM"] as const).map((x, i) => {
            const on = (x === "PM") === pm;
            return (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPm(x === "PM")}
                className={cn(
                  "relative flex-1 text-[13px] font-semibold tracking-wide transition-colors outline-none focus-visible:bg-white/[0.08]",
                  i === 1 && "border-t border-white/12",
                  on ? "text-white" : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId="ampm-thumb" className="absolute inset-0 bg-primary" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative">{x}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* dial */}
      <div
        ref={dial}
        role="slider"
        tabIndex={0}
        aria-label={mode === "hour" ? "Hour" : "Minute"}
        aria-valuemin={mode === "hour" ? 1 : 0}
        aria-valuemax={mode === "hour" ? 12 : 59}
        aria-valuenow={mode === "hour" ? h : m}
        aria-valuetext={`${h}:${pad2(m)} ${pm ? "PM" : "AM"}`}
        onKeyDown={(e) => {
          const d = e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          if (mode === "hour") setH((v) => ((v - 1 + d + 12) % 12) + 1);
          else setM((v) => (v + d + 60) % 60);
        }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); pick(e.clientX, e.clientY, false); }}
        onPointerMove={(e) => { if (drag) pick(e.clientX, e.clientY, false); }}
        onPointerUp={(e) => { setDrag(false); pick(e.clientX, e.clientY, true); }}
        className="relative mx-auto mt-5 cursor-pointer touch-none rounded-full bg-white/[0.045] ring-1 ring-white/[0.07] outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        style={{ width: DIAL, height: DIAL }}
      >
        {/* hand */}
        <div
          className={cn("absolute top-1/2 left-1/2 origin-bottom", !drag && "transition-transform duration-200 ease-out")}
          style={{ height: R, width: 2, marginLeft: -1, marginTop: -R, transform: `rotate(${deg}deg)` }}
        >
          <div className="h-full w-full bg-primary" />
          <div className={cn("absolute left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-lg shadow-primary/40", !onNumber && "ring-4 ring-primary/25")} style={{ top: 0 }}>
            {!onNumber && <span className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-white" />}
          </div>
        </div>
        <span className="absolute top-1/2 left-1/2 size-2.5 -translate-1/2 rounded-full bg-primary ring-4 ring-primary/20" />

        {/* numbers */}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={mode} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.18 }} className="pointer-events-none absolute inset-0">
            {(mode === "hour" ? HOUR_NUMS : MINUTE_NUMS).map((n) => {
              const a = (mode === "hour" ? (n % 12) / 12 : n / 60) * Math.PI * 2;
              const active = mode === "hour" ? n === h : n === m;
              return (
                <span
                  key={n}
                  className={cn("absolute grid size-10 -translate-1/2 place-items-center text-[15px] tabular transition-colors", active ? "font-semibold text-white" : "text-foreground/80")}
                  style={{ left: round2(C + R * Math.sin(a)), top: round2(C - R * Math.cos(a)) }}
                >
                  {mode === "hour" ? n : pad2(n)}
                </span>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={setNow} className="rounded-lg px-2 py-1 text-xs font-medium text-violet-300 transition-colors hover:bg-white/[0.05]">
          Now
        </button>
        <p className="text-[11px] text-muted-foreground">{mode === "hour" ? "Pick the hour" : "Pick the minutes"} · or type it</p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="h-11 rounded-xl border border-white/10 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onConfirm(to24(h, m, pm))}
          className="h-11 rounded-xl bg-primary text-sm font-semibold text-white shadow-md shadow-primary/30 transition-colors hover:bg-primary/90 active:scale-[0.99]"
        >
          Set {h}:{pad2(m)} {pm ? "PM" : "AM"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- file drop ---------------- */
const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function FileDrop({
  file, onChange, accept = "image/*,.pdf", hint = "PDF, JPG or PNG · up to 5 MB", maxBytes = 5 * 1024 * 1024, onError,
}: { file: File | null; onChange: (f: File | null) => void; accept?: string; hint?: string; maxBytes?: number; onError?: (msg: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const preview = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f?: File | null) => {
    if (!f) return;
    if (f.size > maxBytes) return onError?.(`File is too large (max ${fmtSize(maxBytes)}).`);
    onChange(f);
  };

  return (
    <div>
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <AnimatePresence mode="wait" initial={false}>
        {file ? (
          <motion.div
            key="file"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/[0.07] p-2.5"
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-11 shrink-0 rounded-lg object-cover ring-1 ring-white/10" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-rose-500/15 text-rose-300"><FileText className="size-5" /></span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">{file.name}</span>
              <span className="block text-[11px] text-muted-foreground">{fmtSize(file.size)} · <button type="button" className="text-violet-300 hover:underline" onClick={() => input.current?.click()}>Replace</button></span>
            </span>
            <button type="button" aria-label="Remove file" onClick={() => onChange(null)} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive">
              <X className="size-4" />
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="drop"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
            className={cn(
              "group relative flex w-full flex-col items-center gap-1.5 overflow-hidden rounded-xl border border-dashed px-4 py-5 text-center transition-all",
              over ? "border-primary bg-primary/10" : "border-white/15 bg-background/40 hover:border-primary/60 hover:bg-primary/[0.05]",
            )}
          >
            <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(closest-side,rgb(139_61_255/0.12),transparent)] opacity-0 transition-opacity group-hover:opacity-100" />
            <span className="relative grid size-10 place-items-center rounded-xl bg-primary/15 text-violet-300 transition-transform group-hover:-translate-y-0.5">
              <UploadCloud className="size-5" />
            </span>
            <span className="relative text-[13px] font-medium">
              <span className="text-violet-300">Click to upload</span> or drag &amp; drop
            </span>
            <span className="relative flex items-center gap-1 text-[11px] text-muted-foreground"><ImageIcon className="size-3" /> {hint}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
