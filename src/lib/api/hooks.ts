"use client";

import { keepPreviousData, type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, get, post } from "./client";
import type * as T from "./types";
import { useAuth } from "@/lib/auth";

export const qk = {
  home: ["home"] as const,
  profile: ["profile"] as const,
  config: ["config"] as const,
  requests: (y: number, m: number, s: string) => ["requests", y, m, s] as const,
  holidays: (past: boolean) => ["holidays", past] as const,
  attendance: (m: number, y: number) => ["attendance", m, y] as const,
  remote: ["remote"] as const,
  leave: (m: number, y: number) => ["leave", m, y] as const,
  leaveCancel: (id: number) => ["leave-cancel", id] as const,
  payslip: (y?: number, m?: number) => ["payslip", y ?? 0, m ?? 0] as const,
  finance: ["finance"] as const,
  advanceBalance: ["advance-balance"] as const,
  notifications: ["notifications"] as const,
  sessions: ["sessions"] as const,
};

/* ---------------- employee ---------------- */
const fetchHome = () => get<T.HomeResp>("/employee/home/");
const fetchAttendanceLog = (month: number, year: number) =>
  get<T.AttendanceLogResp>("/attendances/app/attendance-log/", { month, year, log_month: month, log_year: year, data_count: 62 });
const fetchLeaveData = (month: number, year: number) =>
  get<T.LeaveAppData>("/leaves/employee-leave-app-data/", { month, year, data_count: 200 });

/**
 * Starts the dashboard's key calls right after sign-in, alongside the page load, so it opens with
 * data. Only three: browsers allow ~6 connections per host on HTTP/1.1 (the dev server), and more
 * would queue the page request itself. The rest load when the dashboard mounts.
 */
export function prefetchDashboard(qc: QueryClient) {
  const n = new Date();
  const m = n.getMonth() + 1, y = n.getFullYear();
  void qc.prefetchQuery({ queryKey: qk.home, queryFn: fetchHome });
  void qc.prefetchQuery({ queryKey: qk.attendance(m, y), queryFn: () => fetchAttendanceLog(m, y) });
  void qc.prefetchQuery({ queryKey: qk.leave(m, y), queryFn: () => fetchLeaveData(m, y) });
}

export const useHome = () => useQuery({ queryKey: qk.home, queryFn: fetchHome, refetchInterval: 60_000 });

/** Employee profile; company admins have none, so it is skipped for them. */
export function useProfile() {
  const { employeeId } = useAuth();
  return useQuery({
    queryKey: qk.profile,
    queryFn: () => get<{ data: T.MyProfile }>("/employee/my-profile/").then((r) => r.data),
    staleTime: 5 * 60_000,
    enabled: employeeId != null,
  });
}

export const useAppConfig = () =>
  useQuery({
    queryKey: qk.config,
    queryFn: () => get<{ employee_config: T.EmployeeConfig }>("/manager/app/app-config/", { active_role: "EMPLOYEE" }).then((r) => r.employee_config),
    staleTime: 5 * 60_000,
  });

/** Feature flags: live config when loaded, else the flags captured at login. */
export function useFeatures(): T.EmployeeConfig {
  const { session } = useAuth();
  const { data } = useAppConfig();
  return (
    data ??
    session?.employee_config ?? {
      attendance_request: false, punch_request: false, delete_punch: false, leave_request: false,
      leave_cancel: false, advance_salary_request: false, remote_work_request: false,
    }
  );
}

export const useRequests = (year: number, month: number, status = "ALL") =>
  useQuery({
    queryKey: qk.requests(year, month, status),
    queryFn: () => get<T.RequestsResp>("/employee/requests/", { year, month, status }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

export const useHolidays = (includePast = true) =>
  useQuery({
    queryKey: qk.holidays(includePast),
    queryFn: () => get<T.HolidaysResp>("/employee/app-active-holidays/", { include_past: includePast }),
    staleTime: 30 * 60_000,
  });

export function useUpdateAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File | null) => {
      const fd = new FormData();
      if (file) fd.append("profile_picture", file);
      else fd.append("delete_profile_picture", "true");
      return post<{ data: T.MyProfile; message: string }>("/employee/my-profile/", fd);
    },
    onSuccess: (r) => qc.setQueryData(qk.profile, r.data),
  });
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: (b: { current_password: string; new_password: string; confirm_password: string }) =>
      post<{ message: string }>("/employee/change-password/", b),
  });

/* ---------------- attendance ---------------- */
export const useAttendanceLog = (month: number, year: number, enabled = true) =>
  useQuery({
    queryKey: qk.attendance(month, year),
    enabled,
    queryFn: () => fetchAttendanceLog(month, year),
    placeholderData: keepPreviousData,
  });

function useInvalidateAttendance() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["attendance"] });
    qc.invalidateQueries({ queryKey: qk.home });
    qc.invalidateQueries({ queryKey: ["requests"] });
  };
}

export const usePunchMeta = (employeeId?: number | null) =>
  useQuery({
    queryKey: ["punch-meta", employeeId],
    enabled: !!employeeId,
    queryFn: () => get<{ categorys: T.Choice[]; has_remote_request: boolean }>(`/attendances/app/single-punch-request/${employeeId}/`),
    staleTime: 10 * 60_000,
  });

export const useAttendanceRequestMeta = (employeeId?: number | null) =>
  useQuery({
    queryKey: ["attendance-request-meta", employeeId],
    enabled: !!employeeId,
    queryFn: () => get<{ category_choices: T.Choice[]; has_remote_request: boolean }>(`/attendances/app/punch-request/${employeeId}/`),
    staleTime: 10 * 60_000,
  });

export const useDeleteMeta = (employeeId?: number | null) =>
  useQuery({
    queryKey: ["delete-meta", employeeId],
    enabled: !!employeeId,
    queryFn: () => get<{ category_choices: T.Choice[] }>(`/attendances/app/log-delete-request/${employeeId}/`),
    staleTime: 10 * 60_000,
  });

export function useSinglePunchRequest() {
  const { employeeId } = useAuth();
  const done = useInvalidateAttendance();
  return useMutation({
    mutationFn: (b: { date: string; punch_time: string; category: string; note: string; is_remote?: boolean }) =>
      post<{ message: string }>(`/attendances/app/single-punch-request/${employeeId}/`, b),
    onSuccess: done,
  });
}

export function useAttendanceRequest() {
  const { employeeId } = useAuth();
  const done = useInvalidateAttendance();
  return useMutation({
    mutationFn: (b: { date: string; clock_in?: string; clock_out?: string; category: string; note: string; is_remote?: boolean }) =>
      post<{ message: string }>(`/attendances/app/punch-request/${employeeId}/`, b),
    onSuccess: done,
  });
}

export function useDeletePunchRequest() {
  const { employeeId } = useAuth();
  const done = useInvalidateAttendance();
  return useMutation({
    mutationFn: (b: { punch_time_iso: string; category: string; request_note?: string }) =>
      post<{ message: string }>(`/attendances/app/log-delete-request/${employeeId}/`, b),
    onSuccess: done,
  });
}

export const useRemoteRequests = () =>
  useQuery({
    queryKey: qk.remote,
    queryFn: () => get<{ data: T.RemoteWorkItem[]; half_day_choices: T.Choice[] }>("/attendances/app/employee-remote-work-request/"),
  });

export function useCreateRemoteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { start_date: string; end_date: string; start_day_type: string; end_day_type: string; reason: string }) =>
      post<{ message: string }>("/attendances/app/employee-remote-work-request/", b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.remote });
      qc.invalidateQueries({ queryKey: ["requests"] });
      qc.invalidateQueries({ queryKey: qk.home });
    },
  });
}

/* ---------------- leave ---------------- */
export const useLeaveData = (month: number, year: number) =>
  useQuery({
    queryKey: qk.leave(month, year),
    queryFn: () => fetchLeaveData(month, year),
    placeholderData: keepPreviousData,
  });

export function useLeavePreview(params: { from_date?: string; to_date?: string; start_day_type: string; end_day_type: string }) {
  const { employeeId } = useAuth();
  const ready = !!(employeeId && params.from_date && params.to_date);
  return useQuery({
    queryKey: ["leave-preview", employeeId, params],
    enabled: ready,
    retry: false,
    queryFn: () => get<T.ExcludedDatesResp>("/leaves/get-excluded-dates-ajax/", { employee_id: employeeId, ...params }),
  });
}

export function useApplyLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fd: FormData) => post<{ message: string }>("/leaves/employee-apply-leave/", fd),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave"] });
      qc.invalidateQueries({ queryKey: qk.home });
    },
  });
}

export const useLeaveCancelDetail = (id: number | null) =>
  useQuery({
    queryKey: qk.leaveCancel(id ?? 0),
    enabled: !!id,
    queryFn: () => get<T.LeaveCancelDetail>(`/leaves/get-leave-detail-for-cancel/${id}/`).then((r) => r.data),
  });

export function useCancelLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { leave_application_id: number; cancel_dates: string[]; reason: string }) =>
      post<{ message: string }>("/leaves/employee-cancel-leave-request/", b),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: ["leave"] });
      qc.invalidateQueries({ queryKey: qk.leaveCancel(v.leave_application_id) });
      qc.invalidateQueries({ queryKey: qk.home });
    },
  });
}

export function useUploadCertificate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => {
      const fd = new FormData();
      fd.append("medical_certificate", file);
      return post<{ message: string }>(`/leaves/upload-medical-certificate/${id}/`, fd);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave"] }),
  });
}

/* ---------------- payroll ---------------- */
export const usePayslip = (year?: number, month?: number) =>
  useQuery({
    queryKey: qk.payslip(year, month),
    queryFn: () => get<T.PayslipResp>("/payroll/employee-payslips/v2/", year && month ? { year, month } : undefined),
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useFinancialHistory = () =>
  useQuery({ queryKey: qk.finance, queryFn: () => get<T.FinancialHistoryResp>("/payroll/employee-financial-history/", { data_count: 100 }) });

export const useAdvanceBalance = (enabled = true) =>
  useQuery({
    queryKey: qk.advanceBalance,
    enabled,
    retry: false,
    queryFn: () => get<{ balance: T.AdvanceBalance }>("/payroll/employee-advance-request-create/").then((r) => r.balance),
  });

export function useRequestAdvance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { amount: string; purpose: string }) => post<{ message: string }>("/payroll/employee-advance-request-create/", b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.finance });
      qc.invalidateQueries({ queryKey: qk.advanceBalance });
      qc.invalidateQueries({ queryKey: ["requests"] });
    },
  });
}

/* ---------------- notifications & sessions ---------------- */
/** The ERP scopes notifications by mode: EMPLOYEE, BRANCH (uses X-Active-Branch-Id), or none for company admins. */
function useNotifMode() {
  const { session } = useAuth();
  const role = session?.active_role ?? "EMPLOYEE";
  const mode = role === "COMPANY" ? undefined : role;
  return { mode, key: [...qk.notifications, role, session?.active_branch?.id ?? 0] as const };
}

export function useNotifications() {
  const { mode, key } = useNotifMode();
  return useInfiniteQuery({
    queryKey: key,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => get<T.NotificationsResp>("/user/notifications/", { mode, page: pageParam }),
    getNextPageParam: (last) => (last.has_next ? last.number + 1 : undefined),
    refetchInterval: 90_000,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  const { mode } = useNotifMode();
  return useMutation({
    mutationFn: (id?: number) => post<{ message: string }>("/user/notifications/", { ...(id ? { id } : {}), ...(mode ? { mode } : {}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }),
  });
}

export const useSessions = () =>
  useQuery({ queryKey: qk.sessions, queryFn: () => get<{ sessions: T.Session[] }>("/user/sessions/").then((r) => r.sessions) });

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | "others") => del(id === "others" ? "/user/sessions/revoke-all-other/" : `/user/sessions/revoke/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions }),
  });
}
