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
      <PopoverContent align="start" sideOffset={6} className="w-[19rem] rounded-2xl border border-white/10 bg-popover p-3 shadow-2xl shadow-black/60">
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

/* ---------------- time (analog clock dial) ---------------- */
function splitTime(v: string) {
  const [h24, m] = (v || format(new Date(), "HH:mm")).split(":").map(Number);
  return { h: h24 % 12 || 12, m: m || 0, pm: h24 >= 12 };
}
const to24 = (h: number, m: number, pm: boolean) => `${String((h % 12) + (pm ? 12 : 0)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

export function TimeField({
  value, onChange, placeholder = "Select time", title = "Select Time", onClear,
}: { value: string; onChange: (v: string) => void; placeholder?: string; title?: string; onClear?: () => void }) {
  const [open, setOpen] = useState(false);
  const label = value ? format(parse(value, "HH:mm", new Date()), "hh:mm a") : null;
  return (
    <>
      <div className="relative">
        <button type="button" className={fieldCls} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className={cn("min-w-0 flex-1 truncate tabular", !label && "text-muted-foreground")}>{label ?? placeholder}</span>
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

function ClockPicker({ value, onConfirm, onCancel }: { value: string; onConfirm: (v: string) => void; onCancel: () => void }) {
  const init = splitTime(value);
  const [h, setH] = useState(init.h);
  const [m, setM] = useState(init.m);
  const [pm, setPm] = useState(init.pm);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const [drag, setDrag] = useState(false);
  const dial = useRef<HTMLDivElement>(null);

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

  const seg = (active: boolean) =>
    cn("rounded-xl px-3 py-1 tabular transition-colors", active ? "bg-primary/20 text-white ring-1 ring-primary/50" : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground");

  return (
    <div className="select-none">
      {/* digital readout: tap a part to edit it */}
      <div className="flex items-center justify-center gap-3">
        <div className="flex items-center text-[2.6rem] leading-none font-semibold">
          <button type="button" className={seg(mode === "hour")} onClick={() => setMode("hour")} aria-label="Edit hours">{String(h).padStart(2, "0")}</button>
          <span className="px-0.5 text-muted-foreground">:</span>
          <button type="button" className={seg(mode === "minute")} onClick={() => setMode("minute")} aria-label="Edit minutes">{String(m).padStart(2, "0")}</button>
        </div>
        <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 text-xs font-semibold" role="radiogroup" aria-label="AM or PM">
          {(["AM", "PM"] as const).map((x) => {
            const on = (x === "PM") === pm;
            return (
              <button key={x} type="button" role="radio" aria-checked={on} onClick={() => setPm(x === "PM")} className={cn("px-3 py-1.5 transition-colors", on ? "bg-primary text-white" : "text-muted-foreground hover:bg-white/[0.06]")}>
                {x}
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
        className="relative mx-auto mt-5 cursor-pointer touch-none rounded-full bg-white/[0.04] ring-1 ring-white/[0.06] outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        style={{ width: DIAL, height: DIAL }}
      >
        {/* hand */}
        <div
          className={cn("absolute top-1/2 left-1/2 origin-bottom", !drag && "transition-transform duration-200 ease-out")}
          style={{ height: R, width: 2, marginLeft: -1, marginTop: -R, transform: `rotate(${deg}deg)` }}
        >
          <div className="h-full w-full bg-primary" />
          <div className={cn("absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-lg shadow-primary/50", onNumber ? "size-9" : "size-9 ring-4 ring-primary/30")} style={{ top: 0 }}>
            {!onNumber && <span className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-white" />}
          </div>
        </div>
        <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-primary" />

        {/* numbers */}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={mode} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.18 }} className="pointer-events-none absolute inset-0">
            {(mode === "hour" ? HOUR_NUMS : MINUTE_NUMS).map((n) => {
              const a = (mode === "hour" ? (n % 12) / 12 : n / 60) * Math.PI * 2;
              const active = mode === "hour" ? n === h : n === m;
              return (
                <span
                  key={n}
                  className={cn("absolute grid size-9 -translate-1/2 place-items-center text-sm tabular transition-colors", active ? "font-semibold text-white" : "text-foreground/80")}
                  style={{ left: C + R * Math.sin(a), top: C - R * Math.cos(a) }}
                >
                  {mode === "hour" ? n : String(n).padStart(2, "0")}
                </span>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        {mode === "hour" ? "Tap or drag to pick the hour" : "Tap or drag to pick the minutes"}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-white/10 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onConfirm(to24(h, m, pm))}
          className="h-10 rounded-xl bg-primary text-sm font-semibold text-white shadow-md shadow-primary/30 transition-colors hover:bg-primary/90 active:scale-[0.99]"
        >
          Confirm Time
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
