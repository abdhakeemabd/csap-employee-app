import type { AppSession, Role } from "@/lib/api/types";

/** Landing page for each role. */
export const ROLE_HOME: Record<Role, string> = {
  EMPLOYEE: "/dashboard",
  BRANCH: "/manager",
  COMPANY: "/admin",
};

/** Path prefixes owned by the manager and admin sections; everything else is the employee portal. */
const PREFIX: Record<Exclude<Role, "EMPLOYEE">, string> = { BRANCH: "/manager", COMPANY: "/admin" };

export function roleOfPath(path: string): Role {
  if (path === PREFIX.BRANCH || path.startsWith(PREFIX.BRANCH + "/")) return "BRANCH";
  if (path === PREFIX.COMPANY || path.startsWith(PREFIX.COMPANY + "/")) return "COMPANY";
  return "EMPLOYEE";
}

export const homeFor = (s: AppSession | null) => ROLE_HOME[s?.active_role ?? "EMPLOYEE"];

/** Pages shared by every role (no role prefix, no employee data needed). */
const SHARED = ["/privacy", "/notifications", "/profile/security"];
export const isSharedPath = (path: string) => SHARED.some((p) => path === p || path.startsWith(p + "/"));

/** Whether the signed-in session may open `path`. */
export function canOpen(s: AppSession, path: string) {
  return isSharedPath(path) || roleOfPath(path) === s.active_role;
}

export const ROLE_LABEL: Record<Role, string> = { EMPLOYEE: "Employee", BRANCH: "Branch Manager", COMPANY: "Admin" };
