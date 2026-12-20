import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecordRow } from "@/lib/attendance/queries";
import type { HolidayRecord } from "@/lib/holidays/queries";
import type { LeaveYearRow } from "@/lib/leave/queries";
import type { Employee } from "@/types";

export interface RecentUpdateRow {
  id: string;
  employee_id: string;
  attendance_date: string;
  status: string;
  updated_at: string;
}

export interface DashboardBundle {
  todayStr: string;
  year: number;
  month: number;
  employees: Employee[];
  todayRecords: AttendanceRecordRow[];
  monthRecords: AttendanceRecordRow[];
  leaveYears: LeaveYearRow[];
  upcomingHolidays: HolidayRecord[];
  recentUpdates: RecentUpdateRow[];
}

export async function getDashboardBundle(): Promise<DashboardBundle> {
  const supabase = await createClient();
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const mm = String(month).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const todayStr = `${year}-${mm}-${dd}`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthStart = `${year}-${mm}-01`;
  const monthEnd = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;

  const [empRes, monthRecRes, lyRes, holRes, recentRes] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .eq("status", "active")
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_records")
      .select("id, employee_id, attendance_date, status, notes")
      .gte("attendance_date", monthStart)
      .lte("attendance_date", monthEnd),
    supabase.from("leave_years").select("*").eq("year", year),
    supabase
      .from("holidays")
      .select("id, holiday_date, year, name, holiday_type, description")
      .gte("holiday_date", todayStr)
      .order("holiday_date", { ascending: true })
      .limit(5),
    supabase
      .from("attendance_records")
      .select("id, employee_id, attendance_date, status, updated_at")
      .order("updated_at", { ascending: false })
      .limit(8),
  ]);

  const employees = (empRes.data ?? []) as Employee[];
  const monthRecords = (monthRecRes.data ?? []) as AttendanceRecordRow[];
  const todayRecords = monthRecords.filter(
    (r) => r.attendance_date === todayStr
  );

  return {
    todayStr,
    year,
    month,
    employees,
    todayRecords,
    monthRecords,
    leaveYears: (lyRes.data ?? []).map((row) => ({
      ...row,
      cl_allocated: Number(row.cl_allocated),
      cl_used: Number(row.cl_used),
      sl_allocated: Number(row.sl_allocated),
      sl_used: Number(row.sl_used),
      short_leave_hours: Number(row.short_leave_hours),
      short_leave_cl_deducted: Number(row.short_leave_cl_deducted),
      pending_cl_deduction: Number(row.pending_cl_deduction),
    })) as LeaveYearRow[],
    upcomingHolidays: (holRes.data ?? []) as HolidayRecord[],
    recentUpdates: (recentRes.data ?? []) as RecentUpdateRow[],
  };
}
