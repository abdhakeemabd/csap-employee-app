import {
  BriefcaseBusiness, Calendar, CalendarCheck2, CalendarDays, ClipboardCheck, Clock, House, Inbox,
  LayoutDashboard, PartyPopper, UserRound, UsersRound, Wallet, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/api/types";

/**
 * Items of the floating bottom dock (and the top-bar search). Notifications live behind the bell.
 * `exact`: only highlight on that exact path (section home pages that prefix every other page).
 * `badge`: the dock shows a count on this item (pending requests).
 * `phoneHidden`: left out of the dock on phones (< 640px) to keep it to five items; still in search.
 * `phoneLabel`: shorter dock label on phones.
 */
export type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: "requests"; phoneHidden?: boolean; phoneLabel?: string };

const EMPLOYEE: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/attendance", label: "Attendance", icon: Clock, phoneLabel: "Time" },
  { href: "/leave", label: "Leave", icon: Calendar },
  { href: "/holidays", label: "Holidays", icon: PartyPopper, phoneHidden: true },
  { href: "/salary", label: "Salary", icon: Wallet },
  { href: "/requests", label: "Requests", icon: Inbox, badge: "requests", phoneHidden: true },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const MANAGER: NavItem[] = [
  { href: "/manager", label: "Home", icon: House, exact: true },
  { href: "/manager/approvals", label: "Approvals", icon: ClipboardCheck },
  { href: "/manager/attendance", label: "Attendance", icon: CalendarCheck2 },
  { href: "/manager/employees", label: "Team", icon: UsersRound },
  { href: "/manager/leaves", label: "Leaves", icon: CalendarDays },
  { href: "/manager/profile", label: "Profile", icon: UserRound },
];

const ADMIN: NavItem[] = [
  { href: "/admin", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/admin/approvals", label: "Approvals", icon: ClipboardCheck },
  { href: "/admin/attendance", label: "Attendance", icon: CalendarCheck2 },
  { href: "/admin/employees", label: "Employees", icon: UsersRound },
  { href: "/admin/branches", label: "Branches", icon: BriefcaseBusiness },
  { href: "/admin/profile", label: "Profile", icon: UserRound },
];

export const NAV_BY_ROLE: Record<Role, NavItem[]> = { EMPLOYEE, BRANCH: MANAGER, COMPANY: ADMIN };
export const navFor = (role: Role | undefined) => NAV_BY_ROLE[role ?? "EMPLOYEE"];

export function isActive(pathname: string, item: NavItem | string) {
  const href = typeof item === "string" ? item : item.href;
  if (typeof item !== "string" && item.exact) return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}
