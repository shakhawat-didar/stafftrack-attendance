import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecordRow, HolidayRow } from "@/lib/attendance/queries";
import type { LeaveYearRow, ShortLeaveRow } from "@/lib/leave/queries";
import type { Employee } from "@/types";

export async function getMonthlyReportData(year: number, month: number) {
  const supabase = await createClient();
  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDate = `${year}-${mm}-01`;
  const endDate = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;

  const [empRes, recRes, slRes, lyRes, holRes, woRes] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_records")
      .select("id, employee_id, attendance_date, status, notes")
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate),
    supabase
      .from("short_leave_records")
      .select("*")
      .gte("leave_date", startDate)
      .lte("leave_date", endDate),
    supabase.from("leave_years").select("*").eq("year", year),
    supabase
      .from("holidays")
      .select("id, holiday_date, name, holiday_type")
      .gte("holiday_date", startDate)
      .lte("holiday_date", endDate),
    supabase
      .from("weekly_off_settings")
      .select("day_of_week, is_weekly_off")
      .eq("is_weekly_off", true),
  ]);

  const employees = (empRes.data ?? []) as Employee[];
  const records = (recRes.data ?? []) as AttendanceRecordRow[];
  const shortLeaves = (slRes.data ?? []).map((s) => ({
    ...s,
    hours: Number(s.hours),
  })) as ShortLeaveRow[];
  const leaveYears = (lyRes.data ?? []).map((ly) => ({
    ...ly,
    cl_allocated: Number(ly.cl_allocated),
    cl_used: Number(ly.cl_used),
    sl_allocated: Number(ly.sl_allocated),
    sl_used: Number(ly.sl_used),
    short_leave_hours: Number(ly.short_leave_hours),
    short_leave_cl_deducted: Number(ly.short_leave_cl_deducted),
    pending_cl_deduction: Number(ly.pending_cl_deduction),
  })) as LeaveYearRow[];

  // Include active employees + any inactive employees who have records in this period
  const recordEmpIds = new Set([
    ...records.map((r) => r.employee_id),
    ...shortLeaves.map((s) => s.employee_id),
  ]);
  const relevantEmployees = employees.filter(
    (e) => e.status === "active" || recordEmpIds.has(e.id)
  );

  return {
    employees: relevantEmployees,
    records,
    shortLeaves,
    leaveYears,
    holidays: (holRes.data ?? []) as HolidayRow[],
    weeklyOffDays: (woRes.data ?? []).map((w) => w.day_of_week as number),
  };
}

export async function getYearlyReportData(year: number) {
  const supabase = await createClient();
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  const [empRes, recRes, slRes, lyRes] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_records")
      .select("id, employee_id, attendance_date, status, notes")
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate),
    supabase.from("short_leave_records").select("*").eq("year", year),
    supabase.from("leave_years").select("*").eq("year", year),
  ]);

  const employees = (empRes.data ?? []) as Employee[];
  const records = (recRes.data ?? []) as AttendanceRecordRow[];
  const shortLeaves = (slRes.data ?? []).map((s) => ({
    ...s,
    hours: Number(s.hours),
  })) as ShortLeaveRow[];
  const leaveYears = (lyRes.data ?? []).map((ly) => ({
    ...ly,
    cl_allocated: Number(ly.cl_allocated),
    cl_used: Number(ly.cl_used),
    sl_allocated: Number(ly.sl_allocated),
    sl_used: Number(ly.sl_used),
    short_leave_hours: Number(ly.short_leave_hours),
    short_leave_cl_deducted: Number(ly.short_leave_cl_deducted),
    pending_cl_deduction: Number(ly.pending_cl_deduction),
  })) as LeaveYearRow[];

  const recordEmpIds = new Set([
    ...records.map((r) => r.employee_id),
    ...shortLeaves.map((s) => s.employee_id),
    ...leaveYears.map((l) => l.employee_id),
  ]);
  const relevantEmployees = employees.filter(
    (e) => e.status === "active" || recordEmpIds.has(e.id)
  );

  return {
    employees: relevantEmployees,
    records,
    shortLeaves,
    leaveYears,
  };
}
