"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { useNow } from "@/components/dashboard/use-now";
import { Stagger, StaggerItem } from "@/components/motion";
import { FlipTile } from "@/components/shared/flip-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { Fireworks } from "./fireworks";

/** The wish is offered from 1 January through this day, once per user and year on each device. */
const LAST_DAY = 7;
/** When the year tile flips over, after the dialog has settled. */
const FLIP_MS = 1100;

const seenKey = (userId: number) => `csap.new-year.seen.${userId}`;

function isSeen(userId: number, year: number) {
  try {
    return localStorage.getItem(seenKey(userId)) === String(year);
  } catch {
    return false;
  }
}

/** New Year wish for every role. Also appears if the app is left open over midnight. */
export function NewYearModal() {
  const { session } = useAuth();
  const now = useNow(60_000);
  if (!session || !now) return null;
  const today = new Date(now);
  if (today.getMonth() !== 0 || today.getDate() > LAST_DAY) return null;
  const { user_id, employee_name, name } = session.session_data;
  const firstName = (employee_name || name || "").trim().split(/\s+/)[0];
  const year = today.getFullYear();
  return <Wish key={`${user_id}-${year}`} userId={user_id} year={year} firstName={firstName} />;
}

function Wish({ userId, year, firstName }: { userId: number; year: number; firstName: string }) {
  const [open, setOpen] = useState(() => !isSeen(userId, year));

  const onOpenChange = (next: boolean) => {
    if (!next) {
      try { localStorage.setItem(seenKey(userId), String(year)); } catch {}
    }
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayProps={{ className: "new-year-backdrop", children: <Fireworks fullScreen active={open} delay={FLIP_MS - 500} /> }}
        className="new-year-card max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] max-w-[min(26rem,calc(100%-2rem))] gap-0 overflow-x-hidden overflow-y-auto rounded-[28px] bg-[#110e19] p-0 shadow-2xl shadow-violet-950/60 ring-white/10 duration-300 sm:max-w-[26rem]"
      >
        <div className="relative isolate flex flex-col items-center overflow-hidden px-6 pt-7 pb-10">
          <div aria-hidden className="new-year-sky absolute inset-0" />
          <Fireworks active={open} delay={FLIP_MS + 250} />
          <Image src="/brand/logo-white.png" alt="CSAPSUITE" width={194} height={59} className="relative h-5 w-auto" />
          <YearTiles year={year} />
        </div>

        <Stagger className="px-6 pt-1 pb-6 text-center sm:px-8 sm:pb-8">
          <StaggerItem>
            <DialogTitle className="text-[26px] leading-tight font-semibold text-balance break-words text-white">
              {firstName ? <>Happy New Year, <span className="text-gradient block">{firstName}!</span></> : "Happy New Year!"}
            </DialogTitle>
          </StaggerItem>
          <StaggerItem>
            <DialogDescription className="mt-3 text-[15px] leading-relaxed text-pretty text-[#b5b0c0]">
              Thank you for all your hard work in {year - 1}. We wish you and your family good health, happiness and success in {year}.
            </DialogDescription>
          </StaggerItem>
          <StaggerItem>
            <Button variant="violet" size="xl" className="mt-6 w-full" onClick={() => onOpenChange(false)}>
              Start {year}
            </Button>
          </StaggerItem>
        </Stagger>
      </DialogContent>
    </Dialog>
  );
}

/** The attendance clock's split-flap tiles, turning over from last year to this one. */
function YearTiles({ year }: { year: number }) {
  const reduced = useReducedMotion();
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTurned(true), FLIP_MS);
    return () => clearTimeout(t);
  }, []);
  const shown = String(turned || reduced ? year : year - 1);
  return (
    <div aria-hidden className="relative mt-8 grid w-full max-w-[232px] grid-cols-2 gap-3">
      <FlipTile value={shown.slice(0, 2)} />
      <FlipTile value={shown.slice(2)} />
    </div>
  );
}
