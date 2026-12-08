"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, get, post } from "./client";
import type * as M from "./manager-types";
import type { ManagerConfig } from "./types";
import { useAuth } from "@/lib/auth";

const B = "/manager/app";

/** Every manager query is keyed by the active branch so switching branches never shows stale data. */
function useBranchKey() {
  const { session } = useAuth();
  return session?.active_branch?.id ?? 0;
}

export const mk = {
  all: ["mgr"] as const,
  home: (b: number) => ["mgr", b, "home"] as const,
  config: (b: number) => ["mgr", b, "config"] as const,
  profile: (b: number) => ["mgr", b, "profile"] as const,
  requests: (b: number, p: object) => ["mgr", b, "requests", p] as const,
  employees: (b: number, p: object) => ["mgr", b, "employees", p] as const,
  employee: (b: number, id: number, p: object) => ["mgr", b, "employee", id, p] as const,
  attendance: (b: number, p: object) => ["mgr", b, "attendance", p] as const,
  leaves: (b: number, p: object) => ["mgr", b, "leaves", p] as const,
  upcoming: (b: number, p: object) => ["mgr", b, "upcoming", p] as const,
  leaveDetail: (b: number, id: number) => ["mgr", b, "leave", id] as const,
  cancelDetail: (b: number, id: number) => ["mgr", b, "cancel", id] as const,
};

const NO_FEATURES: ManagerConfig = {
  attendance_requests: false, punch_requests: false, delete_punch_requests: false, attendance_approve: false,
  leave_requests: false, leave_cancel: false, leave_approve: false, advance_salary_request: false, remote_work_request: false,
};

/** Manager feature flags: live config, else the flags captured at switch time. */
export function useManagerFeatures(enabled = true): ManagerConfig {
  const b = useBranchKey();
  const { session } = useAuth();
  const { data } = useQuery({
    enabled,
    queryKey: mk.config(b),
    queryFn: () =>
      get<{ manager_config: ManagerConfig }>(`${B}/app-config/`, { active_role: "BRANCH", ...(b ? { branch_id: b } : {}) }).then((r) => r.manager_config),
    staleTime: 5 * 60_000,
  });
  if (!enabled) return NO_FEATURES;
  return data ?? session?.manager_config ?? NO_FEATURES;
}

export function useBranchHome() {
  const b = useBranchKey();
  return useQuery({ queryKey: mk.home(b), queryFn: () => get<M.BranchHome>(`${B}/v2/branch-home/`), refetchInterval: 60_000 });
}

export function useManagerProfile() {
  const b = useBranchKey();
  return useQuery({ queryKey: mk.profile(b), queryFn: () => get<{ profile: M.ManagerProfile }>(`${B}/profile/`).then((r) => r.profile), staleTime: 5 * 60_000 });
}

export type RequestFilter = { type: "ALL" | M.AttendanceRequestType; status: "ALL" | "REQUESTED" | "APPROVED" | "REJECTED"; q: string; page: number };
export function useAttendanceRequests(f: RequestFilter) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.requests(b, f),
    queryFn: () => get<M.Paged<M.AttendanceRequestItem>>(`${B}/attendance-requests/`, { ...f, q: f.q || undefined, limit: 20 }),
    placeholderData: keepPreviousData,
  });
}

export type EmployeeFilter = { status: "ALL" | "ACTIVE" | "DEACTIVATE"; q: string; page: number };
export function useBranchEmployees(f: EmployeeFilter) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.employees(b, f),
    queryFn: () => get<M.BranchEmployeesResp>(`${B}/branch-employees/`, { ...f, q: f.q || undefined, page_size: 20 }),
    placeholderData: keepPreviousData,
  });
}

export function useEmployeeDetail(id: number, month: number, year: number, page = 1) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.employee(b, id, { month, year, page }),
    queryFn: () => get<M.EmployeeDetail>(`${B}/branch-employees/v2/${id}/`, { month, year, page, data_count: 31 }),
    placeholderData: keepPreviousData,
    enabled: id > 0,
  });
}

export type AttendanceFilter = { date: string; status: string; q: string; page: number };
export function useBranchAttendance(f: AttendanceFilter) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.attendance(b, f),
    queryFn: () =>
      get<M.Paged<M.BranchAttendanceRow>>(`${B}/branch-attendance/`, { date: f.date, status: f.status || undefined, q: f.q || undefined, page: f.page, limit: 30 }),
    placeholderData: keepPreviousData,
  });
}

export type LeaveFilter = { type: "leave" | "cancel"; status: "" | "requested" | "approved" | "rejected"; q: string; page: number };
export function useBranchLeaves(f: LeaveFilter) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.leaves(b, f),
    queryFn: () => get<M.PageNo<M.BranchLeaveRow>>(`${B}/branch-leaves/`, { ...f, status: f.status || undefined, q: f.q || undefined, page_size: 20 }),
    placeholderData: keepPreviousData,
  });
}

export function useUpcomingLeaves(q: string, page: number) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.upcoming(b, { q, page }),
    queryFn: () => get<M.PageNo<M.UpcomingLeave>>(`${B}/upcoming-leaves/`, { q: q || undefined, page, page_size: 20 }),
    placeholderData: keepPreviousData,
  });
}

export function useLeaveRequestDetail(id: number | null) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.leaveDetail(b, id ?? 0),
    queryFn: () => get<{ data: M.LeaveRequestDetail }>(`${B}/leave-request/${id}/`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useCancelRequestDetail(id: number | null) {
  const b = useBranchKey();
  return useQuery({
    queryKey: mk.cancelDetail(b, id ?? 0),
    queryFn: () => get<{ data: M.CancelRequestDetail }>(`${B}/cancel-leave-request/${id}/`).then((r) => r.data),
    enabled: !!id,
  });
}

/* ---------------- approvals ---------------- */
export type ApprovalKind = "ATTENDANCE" | "DELETE_PUNCH" | "REMOTE" | "LEAVE" | "CANCEL_LEAVE";

const ACTION_PATH: Record<ApprovalKind, string> = {
  ATTENDANCE: "punch-request",
  DELETE_PUNCH: "delete-punch-request",
  REMOTE: "remote-work-request",
  LEAVE: "leave-request",
  CANCEL_LEAVE: "cancel-leave-request",
};

/** Leave endpoints want APPROVE/REJECT; punch, delete-punch and remote want APPROVED/REJECTED. */
function actionValue(kind: ApprovalKind, d: M.Decision) {
  const leaveStyle = kind === "LEAVE" || kind === "CANCEL_LEAVE";
  if (d === "approve") return leaveStyle ? "APPROVE" : "APPROVED";
  return leaveStyle ? "REJECT" : "REJECTED";
}

export function useDecide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id, decision, reason }: { kind: ApprovalKind; id: number; decision: M.Decision; reason?: string }) =>
      post<{ message: string }>(`${B}/${ACTION_PATH[kind]}/${id}/action/`, { action: actionValue(kind, decision), reason: reason?.trim() || undefined }),
    onSuccess: () => qc.invalidateQueries({ queryKey: mk.all }),
  });
}

/* ---------------- act for an employee ---------------- */
export function useProxyMeta(kind: "punch" | "pair" | "delete" | null, empId: number | null) {
  const b = useBranchKey();
  const path = kind === "punch" ? "branch-single-punch" : kind === "pair" ? "branch-punch-request" : "branch-log-delete";
  return useQuery({
    queryKey: ["mgr", b, "proxy-meta", kind, empId],
    queryFn: () => get<M.ProxyMeta>(`${B}/${path}/${empId}/`),
    enabled: !!kind && !!empId,
    staleTime: 10 * 60_000,
  });
}

function useMgrMutation<V>(fn: (v: V) => Promise<{ message: string }>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: mk.all }) });
}

export const useProxySinglePunch = () =>
  useMgrMutation((v: { empId: number; date: string; punch_time: string; category: string; note: string; is_remote: boolean }) =>
    post(`${B}/branch-single-punch/${v.empId}/`, { date: v.date, punch_time: v.punch_time, category: v.category, note: v.note, is_remote: v.is_remote }),
  );

export const useProxyPairPunch = () =>
  useMgrMutation((v: { empId: number; date: string; clock_in?: string; clock_out?: string; category: string; note: string; is_remote: boolean }) =>
    post(`${B}/branch-punch-request/${v.empId}/`, { date: v.date, clock_in: v.clock_in, clock_out: v.clock_out, category: v.category, note: v.note, is_remote: v.is_remote }),
  );

export const useProxyDeletePunch = () =>
  useMgrMutation((v: { empId: number; punch_time_iso: string; category: string; request_note: string }) =>
    post(`${B}/branch-log-delete/${v.empId}/`, { punch_time_iso: v.punch_time_iso, category: v.category, request_note: v.request_note }),
  );

export function useProxyLeaveTypes(empId: number | null) {
  const b = useBranchKey();
  return useQuery({
    queryKey: ["mgr", b, "proxy-leave-types", empId],
    queryFn: () => get<{ leave_types: { id: number; leave_name: string }[] }>(`${B}/branch-apply-leave/`, { employee_id: empId }).then((r) => r.leave_types),
    enabled: !!empId,
  });
}

/** Multipart so a medical certificate can be attached. */
export const useProxyApplyLeave = () => useMgrMutation((fd: FormData) => api<{ message: string }>({ url: `${B}/branch-apply-leave/`, method: "POST", data: fd }));

export function useProxyAdvanceMeta(empId: number | null) {
  const b = useBranchKey();
  return useQuery({
    queryKey: ["mgr", b, "proxy-advance", empId],
    queryFn: () => get<M.AdvanceMeta>(`${B}/branch-advance-salary-request/${empId}/`),
    enabled: !!empId,
  });
}

export const useProxyAdvance = () =>
  useMgrMutation((v: { empId: number; amount: string; purpose: string }) =>
    post(`${B}/branch-advance-salary-request/${v.empId}/`, { amount: v.amount, purpose: v.purpose }),
  );
