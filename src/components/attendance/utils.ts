import type { AttendanceStatus } from "@/lib/api/types";
import type { Tone } from "@/components/shared/page";

/** "07/12/2026 09:12 AM" | "09:12 am" → "9:12 AM" (null for "--:--" / empty). */
export function clock12(value?: string | null) {
  if (!value) return null;
  const m = value.match(/(\d{1,2}):(\d{2})\s?([AP]M)/i);
  return m ? `${Number(m[1])}:${m[2]} ${m[3].toUpperCase()}` : null;
}

/** Backend "HH:MM" → "6h 08m". */
export function hoursText(value?: string | null) {
  const m = value?.match(/^(\d+):(\d{2})/);
  if (!m) return value || "—";
  return `${Number(m[1])}h ${m[2]}m`;
}

/** Seconds → "6h 08m". */
export function secondsText(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

/** Visual family for an attendance status (icon chip, pill, calendar cell). */
export type Kind = "present" | "late" | "absent" | "half" | "leave" | "off" | "holiday" | "progress" | "pending";

export function statusKind(status: AttendanceStatus | null | undefined, inProgress = false): Kind {
  if (inProgress) return "progress";
  switch (status) {
    case "PRESENT":
    case "WEEK_OFF_WORK":
    case "HOLIDAY_WORK":
      return "present";
    case "LATE":
    case "UNDER_TIME":
      return "late";
    case "ABSENT":
      return "absent";
    case "HALF_DAY":
      return "half";
    case "ON_LEAVE":
      return "leave";
    case "WEEK_OFF":
      return "off";
    case "HOLIDAY":
      return "holiday";
    default:
      return "pending";
  }
}

/** Icon chip colours (bg + icon) per kind. */
export const KIND_CHIP: Record<Kind, string> = {
  present: "bg-teal-300/12 text-teal-300",
  late: "bg-amber-300/14 text-amber-300",
  absent: "bg-red-400/14 text-red-300",
  half: "bg-blue-300/12 text-blue-300",
  leave: "bg-violet-400/16 text-violet-300",
  off: "bg-white/[0.07] text-white/55",
  holiday: "bg-pink-300/12 text-pink-300",
  progress: "bg-violet-400/16 text-violet-300",
  pending: "bg-white/[0.07] text-white/55",
};

export const KIND_TONE: Record<Kind, Tone> = {
  present: "success",
  late: "warning",
  absent: "danger",
  half: "info",
  leave: "primary",
  off: "muted",
  holiday: "muted",
  progress: "primary",
  pending: "muted",
};
