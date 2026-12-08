"use client";

import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { get, post } from "./client";
import type { EmployeeDetail } from "./manager-types";

/* Company-admin app: reuses the ERP's /user/company/* app API plus the web HR endpoints (token auth). */

export const ak = {
  all: ["adm"] as const,
  home: ["adm", "home"] as const,
  branches: (p: object) => ["adm", "branches", p] as const,
  branch: (id: number) => ["adm", "branch", id] as const,
  branchEmployees: (id: number, p: object) => ["adm", "branch-emp", id, p] as const,
  attendance: (p: object) => ["adm", "attendance", p] as const,
  employees: (p: object) => ["adm", "employees", p] as const,
  employee: (id: number) => ["adm", "employee", id] as const,
  employeeDetail: (b: number, id: number, p: object) => ["adm", "employee-detail", b, id, p] as const,
  approvals: (kind: AdminKind, p: object) => ["adm", "approvals", kind, p] as const,
  pending: ["adm", "pending"] as const,
};

/* ---------------- types ---------------- */
export type CompanyHome = {
  company_name: string; company_id: string; date: string; total_branches: number; total_employees: number;
  present: number; absent: number; pending: number; on_leave: number;
  branches: BranchSummary[];
};
export type BranchSummary = {
  id: number; name: string; manager_name: string; status: string; total_employees: number;
  present: number; absent: number; pending?: number; on_leave: number;
};
type StyleC<T> = { total_items: number; total_pages: number; current_page: number; has_next: boolean; data: T[] };

export type BranchDetail = {
  branch: {
    id: number; name: string; code: string; status: string; date: string; total_employees: number; present: number;
    absent: number; pending: number; on_leave: number; device_summary?: string;
    managers: { id: number; name: string; employee_id: string; profile_picture: string | null; attendance_status: string }[];
  };
};
export type BranchEmployee = {
  id: number; employee_id: string; name: string; job_role: string | null; profile_picture: string | null;
  status: "Active" | "Inactive"; wage_type: string | null;
};

export type AdminAttendance = {
  date: string; date_display: string;
  summary: { employees: number; present: number; absent: number; pending: number; on_leave: number; week_off: number; holiday: number };
  total_items: number; total_pages: number; current_page: number;
  employees: {
    id: number; employee_id: string; name: string; job_role: string | null; profile_picture: string | null; branch_name: string;
    attendance_status: string; attendance_status_raw: string; work_mode: string;
  }[];
  branches?: { id: number; name: string }[];
};

export type AdminEmployee = {
  id: number; employee_id: string; employee_name: string; contact_number: string; email: string; job_role_name: string;
  branch_name: string | null; shift_name: string | null; profile_picture: string | null; is_branch_admin: boolean;
  status: "ACTIVE" | "DEACTIVATE"; date_of_joining: string; last_payroll_display?: string; salary_type: string;
};
type EmployeeListResp = { page: { items: AdminEmployee[]; current_page: number; total_pages: number; total_items: number } };

/* ---------------- dashboard, branches ---------------- */
export const useCompanyHome = () =>
  useQuery({ queryKey: ak.home, queryFn: () => get<{ data: CompanyHome }>("/user/company/home/").then((r) => r.data), refetchInterval: 60_000 });

/** All branches (for filters); the ERP caps `limit` at 100. */
export function useAdminBranches(q = "", page = 1, limit = 100) {
  return useQuery({
    queryKey: ak.branches({ q, page, limit }),
    queryFn: () => get<{ data: StyleC<BranchSummary> }>("/user/company/branches/", { q: q || undefined, page, limit }).then((r) => r.data),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export const useBranchDetail = (id: number) =>
  useQuery({ queryKey: ak.branch(id), queryFn: () => get<{ data: BranchDetail }>(`/user/company/branches/${id}/`).then((r) => r.data), enabled: id > 0 });

export function useAdminBranchEmployees(id: number, status: "all" | "active" | "inactive", q: string, page: number) {
  return useQuery({
    queryKey: ak.branchEmployees(id, { status, q, page }),
    queryFn: () =>
      get<{ data: StyleC<BranchEmployee> & { tabs: { all: number; active: number; inactive: number } } }>(`/user/company/branches/${id}/employees/`, {
        status, q: q || undefined, page, limit: 20,
      }).then((r) => r.data),
    placeholderData: keepPreviousData,
    enabled: id > 0,
  });
}

/* ---------------- attendance ---------------- */
export type AttTab = "all" | "present" | "absent" | "on_leave" | "week_off" | "holiday" | "pending";
export function useCompanyAttendance(p: { date: string; branch: string; tab: AttTab; q: string; page: number }) {
  return useQuery({
    queryKey: ak.attendance(p),
    queryFn: () =>
      get<{ data: AdminAttendance }>("/user/company/attendance/", {
        date: p.date, branch: p.branch || undefined, tab: p.tab, q: p.q || undefined, page: p.page, limit: 30,
      }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

/* ---------------- employees ---------------- */
export function useAdminEmployees(p: { status: "ACTIVE" | "DEACTIVATE" | "ALL"; branch: string; q: string; page: number }) {
  return useQuery({
    queryKey: ak.employees(p),
    queryFn: () =>
      get<EmployeeListResp>("/employee/list/", {
        status: p.status, branch_id: p.branch || undefined, search: p.q || undefined, page: p.page, data_count: 20,
      }).then((r) => r.page),
    placeholderData: keepPreviousData,
  });
}

/** The rich profile lives under the employee's branch, so look the branch up first. */
export function useAdminEmployeeBranch(id: number) {
  return useQuery({
    queryKey: ak.employee(id),
    queryFn: () =>
      get<{ employee: { id: number; employee_branch: number | null; employee_name: string; status: string } }>(`/employee/detail/${id}/`).then((r) => r.employee),
    enabled: id > 0,
    staleTime: 5 * 60_000,
  });
}

export function useAdminEmployeeDetail(branchId: number, id: number, month: number, year: number, page = 1) {
  return useQuery({
    queryKey: ak.employeeDetail(branchId, id, { month, year, page }),
    queryFn: () => get<EmployeeDetail>(`/user/company/branches/${branchId}/employees/${id}/`, { month, year, page, data_count: 31 }),
    placeholderData: keepPreviousData,
    enabled: branchId > 0 && id > 0,
  });
}

export function useToggleEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => post<{ message: string; employee_status: "ACTIVE" | "DEACTIVATE" }>(`/employee/toggle-status/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ak.all }),
  });
}

/* ---------------- approvals ---------------- */
export type AdminKind = "LEAVE" | "PUNCH" | "DELETE_PUNCH" | "REMOTE" | "ADVANCE";
export type AdminStatus = "PENDING" | "APPROVED" | "REJECTED" | "ALL";

/** One shape for every request type so a single card can render them. */
export type AdminRequest = {
  key: string;
  kind: AdminKind;
  /** Id the approve/reject call needs (cancel rows use the cancel-request id). */
  actionId: number;
  isCancel: boolean;
  name: string;
  code: string;
  photo: string | null;
  branch: string;
  title: string;
  lines: string[];
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  statusLabel: string;
  created: string;
  document: string | null;
};
type Page<T> = { items: T[]; page: number; totalPages: number };

const pendingWord: Record<AdminKind, string> = { LEAVE: "REQUESTED", PUNCH: "REQUESTED", DELETE_PUNCH: "REQUESTED", REMOTE: "PENDING", ADVANCE: "PENDING" };

function norm(s: string): AdminRequest["status"] {
  const u = (s || "").toUpperCase();
  if (u === "REQUESTED" || u === "PENDING" || u === "CANCEL_REQUESTED") return "PENDING";
  if (u.includes("APPROV")) return "APPROVED";
  if (u.includes("REJECT")) return "REJECTED";
  return "CANCELLED";
}

type Raw = Record<string, unknown>;
const str = (v: unknown) => (v == null ? "" : String(v));

async function fetchKind(kind: AdminKind, p: { status: AdminStatus; branch: string; q: string; page: number; size: number }): Promise<Page<AdminRequest> & { total: number }> {
  const status = p.status === "ALL" ? undefined : p.status === "PENDING" ? pendingWord[kind] : p.status;
  const common = { branch: p.branch || undefined, search: p.q || undefined, page: p.page, data_count: p.size };

  if (kind === "LEAVE") {
    const r = await get<{ items: Raw[]; number: number; num_pages: number }>("/leaves/list-leave-application/", { ...common, status, include_details: "true" });
    const items = r.items.map((x): AdminRequest => {
      const cancel = x.row_type === "CANCEL_REQUEST";
      return {
        key: `L-${x.id}-${cancel ? x.cancel_request_id : ""}`, kind, isCancel: cancel,
        actionId: Number(cancel ? x.cancel_request_id ?? x.pending_cancel_request_id : x.id),
        name: str(x.employee_name), code: str(x.employee_code), photo: (x.profile_picture as string) ?? null, branch: str(x.branch),
        title: `${cancel ? "Cancel " : ""}${str(x.leave_type)} · ${str(x.total_leave_days).replace(/\.0$/, "")} day(s)`,
        lines: [str(x.from_date) === str(x.to_date) ? str(x.from_date) : `${x.from_date} – ${x.to_date}`, ...str(x.request_dates).split("\n").filter((l) => l && l.includes(":"))],
        reason: str(cancel ? x.cancel_reason || x.reason : x.reason), status: norm(str(x.status)), statusLabel: str(x.status_display),
        created: str(x.created_on || x.applied_date), document: (x.medical_certificate as string) ?? null,
      };
    });
    return { items, page: r.number, totalPages: r.num_pages, total: items.length ? r.num_pages : 0 };
  }

  if (kind === "ADVANCE") {
    const r = await get<{ data: Raw[]; total_pages: number; current_page: number; total_items: number }>("/payroll/advance-requests-list/", { ...common, status });
    const items = r.data.map((x): AdminRequest => ({
      key: `A-${x.id}`, kind, isCancel: false, actionId: Number(x.id), name: str(x.employee_name), code: str(x.employee_code),
      photo: (x.employee_image as string) || null, branch: str(x.branch) === "-" ? "" : str(x.branch),
      title: `Advance salary · ${str(x.amount)}`, lines: [], reason: str(x.purpose), status: norm(str(x.status)),
      statusLabel: str(x.status_display), created: str(x.requested_date), document: null,
    }));
    return { items, page: r.current_page, totalPages: r.total_pages, total: r.total_items };
  }

  const url = kind === "PUNCH" ? "/attendances/punch-request/" : kind === "DELETE_PUNCH" ? "/attendances/log-delete-requests/" : "/attendances/remote-work-requests/";
  const r = await get<{ page: { items: Raw[]; number: number; num_pages: number } }>(url, { ...common, status });
  const items = r.page.items.map((x): AdminRequest => {
    if (kind === "PUNCH") {
      const times = [x.clock_in && `In ${str(x.clock_in).split(" ").slice(1).join(" ")}`, x.clock_out && `Out ${str(x.clock_out).split(" ").slice(1).join(" ")}`].filter(Boolean) as string[];
      return {
        key: `P-${x.id}`, kind, isCancel: false, actionId: Number(x.id), name: str(x.staff_name), code: str(x.staff_employee_id),
        photo: (x.staff_photo as string) || null, branch: str(x.branch_name), title: str(x.category_display) || "Attendance request",
        lines: [str(x.date), times.join(" · ")].filter(Boolean), reason: str(x.request_note), status: norm(str(x.status)),
        statusLabel: str(x.status_display), created: str(x.created_on), document: null,
      };
    }
    if (kind === "DELETE_PUNCH") {
      return {
        key: `D-${x.id}`, kind, isCancel: false, actionId: Number(x.id), name: str(x.staff_name), code: str(x.employee_id),
        photo: (x.profile_picture as string) || null, branch: str(x.branch), title: `Delete punch · ${str(x.category_display)}`,
        lines: [`${str(x.punch_date_display)} at ${str(x.punch_time_display)}`], reason: str(x.request_note), status: norm(str(x.status)),
        statusLabel: str(x.status), created: str(x.created_on), document: null,
      };
    }
    return {
      key: `R-${x.id}`, kind, isCancel: false, actionId: Number(x.id), name: str(x.employee_name), code: str(x.employee_id),
      photo: (x.employee_photo as string) || null, branch: "", title: `Remote work · ${str(x.actual_remote_days || x.total_days).replace(/\.0$/, "")} day(s)`,
      lines: [str(x.start_date) === str(x.end_date) ? str(x.start_date) : `${x.start_date} – ${x.end_date}`, ...str(x.request_dates).split("\n").filter((l) => l.includes(":"))],
      reason: str(x.reason), status: norm(str(x.status)), statusLabel: str(x.status), created: str(x.created_on), document: null,
    };
  });
  return { items, page: r.page.number, totalPages: r.page.num_pages, total: items.length ? r.page.num_pages : 0 };
}

export function useAdminRequests(kind: AdminKind, p: { status: AdminStatus; branch: string; q: string; page: number }) {
  return useQuery({
    queryKey: ak.approvals(kind, p),
    queryFn: () => fetchKind(kind, { ...p, size: 20 }),
    placeholderData: keepPreviousData,
  });
}

export const ADMIN_KINDS: AdminKind[] = ["LEAVE", "PUNCH", "DELETE_PUNCH", "REMOTE", "ADVANCE"];

/**
 * Pending counts per type. The ERP has no count endpoint, so ask each list for one row per page:
 * its page count is then the number of pending items (advance requests report a real total).
 */
export function usePendingCounts() {
  const results = useQueries({
    queries: ADMIN_KINDS.map((kind) => ({
      queryKey: [...ak.pending, kind],
      queryFn: () => fetchKind(kind, { status: "PENDING", branch: "", q: "", page: 1, size: 1 }).then((r) => r.total),
      staleTime: 30_000,
      refetchInterval: 120_000,
    })),
  });
  const counts = Object.fromEntries(ADMIN_KINDS.map((k, i) => [k, results[i].data])) as Record<AdminKind, number | undefined>;
  const total = results.every((r) => r.data !== undefined) ? results.reduce((a, r) => a + (r.data ?? 0), 0) : undefined;
  return { counts, total };
}

export function useAdminDecide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ item, decision, note }: { item: AdminRequest; decision: "approve" | "reject"; note: string }) => {
      const ok = decision === "approve";
      const id = item.actionId;
      switch (item.kind) {
        case "LEAVE":
          if (item.isCancel) return post<{ message: string }>(`/leaves/${ok ? "approve" : "reject"}-cancel-request/${id}/`, { admin_remarks: note });
          return ok
            ? post<{ message: string }>(`/leaves/approve-leave-application/${id}/`)
            : post<{ message: string }>(`/leaves/reject-leave-application/${id}/`, { rejection_reason: note });
        case "PUNCH":
          return post<{ message: string }>(`/attendances/punch-request/${id}/action/`, { action: ok ? "APPROVED" : "REJECTED", note });
        case "DELETE_PUNCH":
          return post<{ message: string }>(`/attendances/log-delete-request/${id}/action/`, { action: ok ? "APPROVED" : "REJECTED", note });
        case "REMOTE":
          return post<{ message: string }>(`/attendances/remote-work-requests/${id}/action/`, { action: ok ? "APPROVED" : "REJECTED", admins_note: note });
        case "ADVANCE":
          // Note: this endpoint wants APPROVE/REJECT, and approving records a real advance payment.
          return post<{ message: string }>(`/payroll/advance-request-status/${id}/`, { action: ok ? "APPROVE" : "REJECT", remarks: note });
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ak.all }),
  });
}
