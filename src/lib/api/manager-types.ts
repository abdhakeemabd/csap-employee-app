/* Types for the CSAP ERP branch-manager endpoints (/api/v1/manager/app/*). Shapes follow manager/api.py. */

export type AttendanceStatus =
  | "PENDING" | "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "UNDER_TIME" | "ON_LEAVE"
  | "WEEK_OFF" | "WEEK_OFF_WORK" | "HOLIDAY" | "HOLIDAY_WORK";
export type PunchRequestStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "CANCELLED";
export type DayType = "FULL" | "FIRST_HALF" | "SECOND_HALF";
export type Choice = { value: string; label: string };

export type DayDetail = { date: string; date_display: string; label: string; excluded: boolean };

/* ---------- request items (attendance-requests, home) ---------- */
export type RequestEmployee = {
  id: number;
  name: string;
  employee_code: string;
  designation: string;
  profile_picture: string | null;
  initials: string;
  wage_type: string | null;
};
type ReqBase = { id: number; sort_date: number; employee: RequestEmployee };
export type PunchRequestItem = ReqBase & {
  request_type: "ATTENDANCE";
  request: { category: string; category_display: string; date_text: string; time_text: string; reason: string; status: PunchRequestStatus; requested_at: string };
};
export type DeletePunchItem = ReqBase & {
  request_type: "DELETE_PUNCH";
  request: { category: string; category_display: string; date_text: string; time_text: string; reason: string; status: PunchRequestStatus; requested_at: string };
};
export type RemoteRequestItem = ReqBase & {
  request_type: "REMOTE";
  request: {
    category: "REMOTE_WORK"; category_display: string; start_date: string; end_date: string;
    start_day_type: DayType; end_day_type: DayType; total_days: number; date_text: string; day_details: DayDetail[];
    time_text: string; reason: string; status: PunchRequestStatus; requested_at: string;
  };
};
export type AttendanceRequestItem = PunchRequestItem | DeletePunchItem | RemoteRequestItem;
export type AttendanceRequestType = AttendanceRequestItem["request_type"];

/* ---------- home (v2) ---------- */
export type BiometricDevice = {
  id: number; name: string; alias: string; serial_number: string; status: "Online" | "Offline";
  is_online: boolean; last_communicated_human: string;
};
export type DashboardLeave = {
  leave_id: number; employee_name: string; employee_id: string; role: string; leave_type: string;
  date_range: string; duration: string; profile_picture: string | null; wage_type: string | null; document: string | null;
  request: { reason?: string; status?: "REQUESTED"; requested_at?: string; date_text?: string; day_details?: DayDetail[] };
};
export type DashboardCancelRequest = {
  cancel_request_id: number; leave_application_id: number;
  employee: { id: number; name: string; employee_code: string; designation: string; profile_picture: string | null; initials: string };
  leave: { leave_type: string; from_date: string; to_date: string; date_text: string; cancel_days: string; duration_text: string; document: string | null };
  request: { reason: string; status: "PENDING"; requested_at: string };
};
export type BranchHome = {
  branch_admin: { name: string; employee_id: string; is_admin?: boolean; is_home_branch: boolean };
  overview: {
    live: boolean; branch_name: string; date: string; total: number; present: number; absent: number;
    pending: number; on_leave: number; has_biometric_device: boolean; device_count: number; device_summary: string;
    devices: BiometricDevice[];
  };
  today_attendance: { id: number; employee_name: string; role: string; status: AttendanceStatus; work_mode: string; profile_picture: string | null }[];
  attendance_requests: AttendanceRequestItem[];
  remote_requests: RemoteRequestItem[];
  leave_requests: DashboardLeave[];
  cancel_leave_requests: DashboardCancelRequest[];
  upcoming_leaves: DashboardLeave[];
};

/* ---------- lists ---------- */
export type Paged<T> = { total_items: number; total_pages: number; current_page: number; has_next: boolean; data: T[] };
export type PageNo<T> = { page: number; page_size: number; total_pages: number; total_items: number; has_next: boolean; data: T[] };

export type BranchEmployee = {
  id: number; employee_id: string; employee_name: string; job_role_name: string; wage_type: string;
  status: string; profile_picture: string | null; initials: string;
};
export type BranchEmployeesResp = {
  all_count: number; active_count: number; inactive_count: number; page: number; page_size: number;
  total_pages: number; total_items: number; has_next: boolean; employees: BranchEmployee[];
};

export type BranchAttendanceRow = {
  id: number; employee_id: string; employee_name: string; initials: string; job_role_name: string; date: string;
  first_in: string | null; last_out: string | null; profile_picture: string | null; status: AttendanceStatus;
  status_display: string; work_mode: string; shift_name: string | null; shift_start: string | null; shift_end: string | null;
};

export type LeaveRow = {
  id: number; row_type: "LEAVE"; employee_id: number; employee_name: string; employee_code: string; initials: string;
  job_role_name: string; profile_picture: string | null; leave_type: string; date_text: string; total_leave_days: string;
  duration_text: string; reason: string; status: "REQUESTED" | "APPROVED" | "REJECTED" | "CANCELLED"; rejection_reason: string;
  document: string | null; request_dates: string;
};
export type CancelRow = {
  id: number; row_type: "CANCEL_REQUEST"; cancel_request_id: number; employee_id: number; employee_name: string;
  employee_code: string; initials: string; job_role_name: string; profile_picture: string | null; leave_type: string;
  date_text: string; total_leave_days: string; duration_text: string; reason: string;
  status: "CANCEL_REQUESTED" | "CANCELLED" | "CANCEL_REJECTED"; status_display: string; rejection_reason: string;
  cancel_request_status: "PENDING" | "APPROVED" | "REJECTED"; cancel_reason: string; document: string | null; request_dates: string;
};
export type BranchLeaveRow = LeaveRow | CancelRow;

export type UpcomingLeave = {
  id: number; employee_id: number; employee_name: string; employee_code: string; initials: string; job_role_name: string;
  profile_picture: string | null; leave_type: string; date_text: string; total_leave_days: string; duration_text: string; applied_date: string;
};

/* ---------- details ---------- */
export type LeaveRequestDetail = {
  id: number;
  employee: { name: string; initials: string; code: string; designation: string; profile_picture: string | null };
  leave: { type: string; date_text: string; day_details: DayDetail[]; date_range: string; duration: string; reason: string; status: string };
};
export type CancelRequestDetail = {
  id: number;
  employee: { name: string; initials: string; code: string; designation: string; profile_picture: string | null };
  previous_request: string;
  cancel_request: string;
  reason: string | null;
};

export type AttendanceLogEntry = {
  date: string; date_display: string; day_name: string; first_in: string; last_out: string; work_mode: string;
  is_remote: boolean; worked_hours: string; status: AttendanceStatus; status_display: string;
  shift_name: string | null; shift_start: string | null; shift_end: string | null; is_regularized: boolean;
  punches: { id: number; clock_in: string | null; clock_in_iso: string | null; clock_out: string | null; clock_out_iso: string | null; duration: string | null; work_mode: string }[];
};
export type LeaveTab = {
  balance_cards: { leave_type: string; leave_code: string; used: number; total: number; left: number }[];
  requests: {
    id: number; leave_type: string; date_range: string; days: number; duration: string; reason: string;
    status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | "CANCEL_REQUESTED"; status_display: string;
  }[];
};
export type PaymentHistoryItem = {
  id: number; month_year: string; payment_date: string; amount: number; net_salary: number;
  status: "PENDING" | "PAID" | "CANCELLED"; salary_type: string; salary_type_display: string; payment_note: string;
};
export type EmployeeDetail = {
  is_deactivated: boolean; is_remote: boolean; month: number; year: number; month_name: string;
  profile: {
    id: number; employee_id: string; employee_name: string; initials: string; job_role_name: string; date_of_joining: string;
    branch_name: string; contact_number: string; email: string; profile_picture: string | null; status: string; wage_type: string | null;
  };
  today_timeline: {
    punches: { time: string; time_iso: string; label: "Checked In" | "Checked Out"; type: "IN" | "OUT"; punch_mode: string; source: string | null }[];
    total_worked_seconds: number;
    is_currently_in: boolean;
  };
  attendance: {
    today: {
      date_display: string; status: AttendanceStatus | null; status_display: string | null; work_mode: string; is_working: boolean;
      check_in: string | null; check_out: string | null; worked_hours: string; shift_name: string | null; shift_start: string | null; shift_end: string | null;
    };
    month_summary: {
      month_display: string; days_present: number; days_absent: number; days_late: number; days_half_day: number;
      days_on_leave: number; days_on_weekoff: number; days_on_holiday: number; days_pending: number; total_hours: string;
    };
    attendance_log: { page: { number: number; num_pages: number; has_next: boolean; items: AttendanceLogEntry[] } };
  };
  leave: LeaveTab;
  salary: {
    net_salary_card: { net_pay: number; total_earnings: number; total_deductions: number; month: string; year: number; is_estimated: boolean } | null;
    payment_history: PaymentHistoryItem[];
    message?: string;
  };
};

export type ManagerProfile = {
  id: number; employee_id: string; employee_name: string; initials: string; profile_picture: string | null; job_role_name: string;
  branch_name: string; subtitle: string; email: string; contact_number: string; alternate_number: string; date_of_birth: string;
  date_of_joining: string; gender: string; nationality: string; address: string; marital_status: string; blood_group: string;
  employment_type: string; shift: string; status: string;
};

/* ---------- proxy (act for an employee) ---------- */
export type ProxyMeta = { employee: { id: number; employee_id: string; employee_name: string }; category_choices: Choice[]; has_remote_request?: boolean };
export type AdvanceMeta = {
  balance: { max_advance_amount: string; advance_paid: string; available_balance: string; year: number; month: number };
  employee: { id: number; employee_name: string; employee_id: string };
};

/** Approve/reject vocabulary differs per endpoint in the ERP. */
export type Decision = "approve" | "reject";
