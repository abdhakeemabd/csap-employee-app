import {
  CalendarDays, Clock3, House, UserRound, WalletCards, Bell, ClipboardList, PartyPopper, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean };

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: House, mobile: true },
  { href: "/attendance", label: "Time", icon: Clock3, mobile: true },
  { href: "/leave", label: "Leave", icon: CalendarDays, mobile: true },
  { href: "/salary", label: "Salary", icon: WalletCards, mobile: true },
  { href: "/requests", label: "Requests", icon: ClipboardList },
  { href: "/holidays", label: "Holidays", icon: PartyPopper },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: UserRound, mobile: true },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}
