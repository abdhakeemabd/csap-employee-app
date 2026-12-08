import {
  Bell, BriefcaseBusiness, CalendarCheck2, CalendarDays, ClipboardCheck, ClipboardList, Clock3, House,
  LayoutDashboard, PartyPopper, UserRound, UsersRound, WalletCards, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/api/types";

/** `exact`: only highlight on that exact path (section home pages that prefix every other page). */
export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean; exact?: boolean };

const EMPLOYEE: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: House, mobile: true },
  { href: "/attendance", label: "Time", icon: Clock3, mobile: true },
  { href: "/leave", label: "Leave", icon: CalendarDays, mobile: true },
  { href: "/salary", label: "Salary", icon: WalletCards, mobile: true },
  { href: "/requests", label: "Requests", icon: ClipboardList },
  { href: "/holidays", label: "Holidays", icon: PartyPopper },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: UserRound, mobile: true },
];

const MANAGER: NavItem[] = [
  { href: "/manager", label: "Home", icon: House, mobile: true, exact: true },
  { href: "/manager/approvals", label: "Approvals", icon: ClipboardCheck, mobile: true },
  { href: "/manager/attendance", label: "Attendance", icon: CalendarCheck2, mobile: true },
  { href: "/manager/employees", label: "Team", icon: UsersRound, mobile: true },
  { href: "/manager/leaves", label: "Leaves", icon: CalendarDays },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/manager/profile", label: "Profile", icon: UserRound, mobile: true },
];

const ADMIN: NavItem[] = [
  { href: "/admin", label: "Home", icon: LayoutDashboard, mobile: true, exact: true },
  { href: "/admin/approvals", label: "Approvals", icon: ClipboardCheck, mobile: true },
  { href: "/admin/attendance", label: "Attendance", icon: CalendarCheck2, mobile: true },
  { href: "/admin/employees", label: "Employees", icon: UsersRound, mobile: true },
  { href: "/admin/branches", label: "Branches", icon: BriefcaseBusiness },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/admin/profile", label: "Profile", icon: UserRound, mobile: true },
];

export const NAV_BY_ROLE: Record<Role, NavItem[]> = { EMPLOYEE, BRANCH: MANAGER, COMPANY: ADMIN };
export const navFor = (role: Role | undefined) => NAV_BY_ROLE[role ?? "EMPLOYEE"];

export function isActive(pathname: string, item: NavItem | string) {
  const href = typeof item === "string" ? item : item.href;
  if (typeof item !== "string" && item.exact) return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}
