export type UserRole = "super_admin" | "admin" | "viewer";

export type EmploymentStatus = "active" | "inactive";

export type AttendanceStatus =
  | "P"
  | "A"
  | "CL"
  | "SL"
  | "SH"
  | "HD"
  | "WO"
  | "H";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  control_number: string;
  full_name: string;
  avatar_url: string | null;
  department: string;
  designation: string;
  joining_date: string;
  status: EmploymentStatus;
  sort_order?: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type PermissionAction =
  | "view_dashboard"
  | "view_employees"
  | "manage_employees"
  | "upload_avatars"
  | "view_attendance"
  | "update_attendance"
  | "view_leaves"
  | "manage_leaves"
  | "view_holidays"
  | "manage_holidays"
  | "manage_weekly_off"
  | "view_reports"
  | "export_reports"
  | "view_audit_logs"
  | "manage_users"
  | "manage_settings"
  | "lock_attendance";
