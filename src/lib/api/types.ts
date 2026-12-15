/* Types for the CSAP ERP employee endpoints (all under /api/v1/). Decimals arrive as strings. */

export type Dec = string;
export type BranchRef = { id: number; name: string; is_home_branch: boolean };

export type EmployeeConfig = {
  attendance_request: boolean;
  punch_request: boolean;
  delete_punch: boolean;
  leave_request: boolean;
  leave_cancel: boolean;
  advance_salary_request: boolean;
  remote_work_request: boolean;
};

/** Backend user types. BRANCH = branch manager view, COMPANY = company admin. */
export type Role = "EMPLOYEE" | "BRANCH" | "COMPANY";

/** Branch-manager feature flags (manager_config), gated per role in the ERP. */
export type ManagerConfig = {
  attendance_requests: boolean;
  punch_requests: boolean;
  delete_punch_requests: boolean;
  attendance_approve: boolean;
  leave_requests: boolean;
  leave_cancel: boolean;
  leave_approve: boolean;
  advance_salary_request: boolean;
  remote_work_request: boolean;
};

export type CompanyDetails = {
  company_id: string | null;
  company_name: string;
  legal_name: string | null;
  primary_contact: string | null;
  mobile: string | null;
  email: string | null;
};

/** Returned by /user/app-login/ and /user/switch-account/ (build_app_session_data). */
export type AppSession = {
  token: string;
  user_type: Role;
  active_role: Role;
  active_branch: BranchRef | null;
  wage_type: string | null;
  can_switch_account: boolean;
  available_roles?: Role[];
  assigned_branches?: BranchRef[];
  employee_config: EmployeeConfig | null;
  manager_config?: ManagerConfig | null;
  config_error: string | null;
  company_details?: CompanyDetails | null;
  session_data: {
    user_id: number;
    username: string;
    name: string;
    status: string;
    employee_id: number | null; // EmployeeProfile pk — used by attendances/app/*/<pk>/
    employee_name: string;
    branch_id: number | null;
    branch_name: string | null;
  };
};

/* ---------- employee ---------- */
export type TimelinePunch = {
  time: string;
  time_iso: string | null;
  label: "Checked In" | "Checked Out";
  type: "IN" | "OUT";
  punch_mode: "OFFICE" | "REMOTE" | "FIELD";
  source: string | null;
};

export type HomeResp = {
  latest_punch: TimelinePunch | null;
  punches: TimelinePunch[];
  total_worked_seconds: number;
  is_currently_in: boolean;
  work_status: string;
  is_remote_today: boolean;
  work_mode: string;
  today_status_text: string;
  upcoming_holidays: { id: number; holiday_name: string; date: string; serial_number: number; day_name: string }[];
  upcoming_leaves: { id: number; leave_type: string; from_date: string; to_date: string; total_leave_days: Dec | null; duration_details: string; status: "REQUESTED" | "APPROVED" }[];
  upcoming_remote_work: { id: number; start_date: string; end_date: string; total_days: string; duration_details: string; status: "PENDING" | "APPROVED" }[];
  employee: { id: number; employee_id: string; employee_name: string };
  device_status: boolean | null;
  device_last_communicated: string | null;
  server_time: string;
  /** Today's shift rules (added to the API for the leave-time card; absent on older backends). */
  shift?: {
    name: string | null;
    start: string | null; // "HH:mm"
    end: string | null;
    is_flexible: boolean;
    half_day_type: "FIRST_HALF" | "SECOND_HALF" | null;
    min_working_seconds: number;
    min_total_seconds: number;
    max_break_seconds: number;
  };
};

export type MyProfile = {
  id: number;
  employee_id: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  email: string;
  phone_number: string;
  wage_type: string;
  job_title: string;
  department: string;
  profile_picture: string | null;
  company_name: string;
  branch_name: string;
};

export type ReqStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
type ReqBase = { id: string; raw_id: number; title: string; subtitle: string; date_display: string; status: ReqStatus; reason: string; admins_note: string | null; created_at: string };
export type AttendanceReqItem = ReqBase & { type: "attendance"; category: string; clock_in: string; clock_out: string };
export type DeletePunchReqItem = ReqBase & { type: "delete_punch"; category: string; clock_in: string; clock_out: string };
export type RemoteReqItem = ReqBase & { type: "remote"; from_date: string; to_date: string; total_days: string };
export type AdvanceReqItem = ReqBase & { type: "advance_salary"; amount: string };
export type AnyRequest = AttendanceReqItem | DeletePunchReqItem | RemoteReqItem | AdvanceReqItem;
export type RequestsResp = { data: { attendance: AttendanceReqItem[]; delete_punch: DeletePunchReqItem[]; remote: RemoteReqItem[]; advance_salary: AdvanceReqItem[] } };

export type Holiday = { id: number; serial_number: number; holiday_name: string; date: string; day_name: string; is_upcoming: boolean };
export type HolidaysResp = {
  holiday_list: { id: number; holiday_list_name: string; from_date: string; to_date: string } | null;
  holidays: Holiday[];
  total_holidays?: number;
};

/* ---------- attendance ---------- */
export type AttendanceStatus =
  | "PENDING" | "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "UNDER_TIME"
  | "ON_LEAVE" | "WEEK_OFF" | "WEEK_OFF_WORK" | "HOLIDAY" | "HOLIDAY_WORK";

export type PunchEntry = {
  id: number;
  clock_in: string | null;
  clock_in_iso: string | null;
  clock_out: string | null;
  clock_out_iso: string | null;
  duration: string | null;
  is_regularized: boolean;
};

export type LogPunchRequest = {
  id: number;
  status: string;
  status_display: string;
  category: string;
  category_display: string;
  clock_in: string | null;
  clock_out: string | null;
  request_note: string;
  admins_note: string;
  requested_at: string | null;
};

export type AttendanceLogEntry = {
  date: string;
  date_display: string;
  day_name: string;
  first_in: string;
  last_out: string;
  work_mode: string;
  worked_hours: string;
  status: AttendanceStatus;
  status_display: string;
  shift_display: string | null;
  is_flexible_shift: boolean;
  is_remote_work: boolean;
  is_regularized: boolean;
  can_request_attendance: boolean;
  punch_request: LogPunchRequest | null;
  punches: PunchEntry[];
};

export type AttendanceLogResp = {
  id: number;
  today: {
    date: string;
    date_display: string;
    status: AttendanceStatus | null;
    status_display: string | null;
    work_mode: string;
    is_remote: boolean;
    is_working: boolean;
    check_in: string | null;
    check_in_iso?: string | null;
    check_out: string | null;
    check_out_iso?: string | null;
    worked_hours: string;
    shift_name: string | null;
    shift_start?: string | null; // "09:00 AM"
    shift_end?: string | null;
    shift_display: string | null;
    is_flexible_shift: boolean;
  };
  month_summary: {
    month: number;
    year: number;
    month_display: string;
    days_present: number;
    days_absent: number;
    days_late: number;
    days_half_day: number;
    days_on_leave: number;
    days_pending: number;
    days_week_off_work: number;
    days_holiday_work: number;
    total_hours: string;
    total_hours_decimal: number;
  };
  attendance_log: {
    month: number;
    year: number;
    month_display: string;
    page: { has_next: boolean; number: number; num_pages: number };
    entries: AttendanceLogEntry[];
  };
  punch_requests: { items: (LogPunchRequest & { date: string | null; date_display: string | null })[]; pending_count: number };
};

export type Choice<V = string> = { value: V; label: string };
export type RemoteWorkItem = {
  id: number;
  start_date: string;
  end_date: string;
  start_day_type: string;
  end_day_type: string;
  total_days: Dec;
  actual_remote_days: Dec;
  duration_details: string;
  reason: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  admins_note: string | null;
  created_on: string | null;
};

/* ---------- leave ---------- */
export type DayType = "FULL" | "FIRST_HALF" | "SECOND_HALF";
export type LeaveCard = { leave_type_id: number | null; leave_type: string | null; allocated: Dec | null; used: Dec | null; left: Dec | null; message?: string };
export type LeaveListItem = {
  id: number;
  leave_type: string;
  leave_type_short: string;
  applied_date: string;
  from_date: string;
  to_date: string;
  total_leave_days: Dec;
  duration_details: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | "CANCEL_REQUESTED" | "CANCEL_REJECTED";
  status_display: string;
  reason: string;
  rejection_reason: string;
  medical_certificate: string | null;
  cancel_reason: string | null;
};
export type LeaveAppData = {
  cards: LeaveCard[];
  upcoming: LeaveListItem[];
  completed: LeaveListItem[];
  leave_types: { id: number; leave_name: string }[];
  selected_month: number;
  selected_year: number;
  leave_period_from: string;
  leave_period_to: string;
};

export type LeaveDateRow = {
  date: string;
  date_display: string;
  day: string;
  is_half_day: boolean;
  day_type: string;
  day_value: Dec;
  status: "ACTIVE" | "CANCELLED";
  is_today: boolean;
  cancellable: boolean;
  blocked_reason: "already_passed" | "attendance_finalized" | null;
};
export type LeaveCancelDetail = {
  data: {
    id: number;
    leave_type: string;
    applied_date: string;
    from_date: string;
    to_date: string;
    total_leave_days: Dec;
    request_dates: string;
    reason: string;
    status: string;
    status_display: string;
    cancel_request_status: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
    can_cancel: boolean;
    dates: LeaveDateRow[];
    pending_cancel_request: { id: number; cancel_dates: string[]; cancel_days: Dec; reason: string } | null;
  };
};

export type ExcludedDatesResp = {
  excluded_dates: { date: string; date_display: string; day_name: string; reason: string; type: string }[];
  actual_leave_days: number;
  calendar_days: number;
  holiday_count: number;
  weekoff_count: number;
};

/* ---------- payroll ---------- */
export type PayslipLine = { name: string; amount: Dec; category: "EARNING" | "DEDUCTION"; is_manual: boolean };
export type AvailableMonth = { year: number; month: number; label: string };
export type Payslip = {
  id: number | null;
  payroll_year: number;
  payroll_month: number;
  month_name: string;
  pay_period: string;
  wage_type: string;
  is_wage_paid: boolean;
  status: "DRAFT" | "GENERATED" | "PAID" | "CANCELLED" | "ESTIMATED";
  is_estimated?: true;
  generated_date: string;
  employee_name: string;
  employee_code: string;
  date_of_joining: string;
  job_role: string;
  govt_id: string;
  payment_mode: string;
  pf_number: string;
  pf_label: string;
  company_name: string;
  company_address: string;
  currency_symbol: string;
  earnings: PayslipLine[];
  deductions: PayslipLine[];
  total_earnings: Dec;
  total_deductions: Dec;
  advance_salary_deduction: Dec;
  net_pay: Dec;
  total_net_pay: Dec;
  salary_in_words: string;
  working_days?: Dec;
  lop_days?: Dec;
  payable_days?: Dec;
  basic_salary?: Dec;
  total_duty_days?: number;
  total_worked_hours_display?: string;
  total_overtime_hours_display?: string;
  total_undertime_hours_display?: string;
  hourly_rate?: Dec;
  basic_wage?: Dec;
};
export type PayslipResp = { data: Payslip; available_months: AvailableMonth[]; employee: { id: number; employee_name: string; employee_code: string; profile_picture: string | null; job_role: string } };

export type PaymentHistoryItem = {
  id: number;
  month: number;
  month_name: string;
  year: number;
  salary_type: "ADVANCE" | "SALARY" | "WAGE_PAY";
  salary_type_display: string;
  payment_amount: Dec;
  payment_date: string;
  payment_note: string;
  net_salary: Dec | 0;
  status: "PENDING" | "PAID" | "CANCELLED";
  status_display: string;
};
export type AdvanceRequestItem = {
  id: number;
  amount: Dec;
  purpose: string;
  status: "Pending" | "Paid" | "Cancelled";
  requested_date: string;
  approved_date: string;
  remarks: string;
};
type Section<T> = { data: T[]; pagination: { current_page: number; total_pages: number; total_items: number; has_next: boolean } };
export type FinancialHistoryResp = { payment_history: Section<PaymentHistoryItem>; advance_requests: Section<AdvanceRequestItem> };
export type AdvanceBalance = { max_advance_amount: Dec; advance_paid: Dec; available_balance: Dec; year: number; month: number };

/* ---------- user ---------- */
export type NotificationItem = {
  id: number;
  title: string;
  body: string;
  notification_type: string;
  reference_id: number | null;
  screen: string;
  status: string;
  module: string | null;
  is_read: boolean;
  created_at: string;
  from_user_name: string;
};
export type NotificationsResp = { items: NotificationItem[]; has_next: boolean; number: number; num_pages: number; unread_count: number };

export type Session = {
  id: number;
  is_current: boolean;
  device: string | null;
  os: string | null;
  browser: string | null;
  location: string | null;
  ip_address: string | null;
  last_active: string | null;
  created: string;
};
