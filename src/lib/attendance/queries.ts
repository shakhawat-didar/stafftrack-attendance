import { createClient } from "@/lib/supabase/server";
import { resolveMonthLockState, type LockReason } from "@/lib/attendance/lock";
import type { AttendanceStatus, Employee } from "@/types";

export interface AttendanceRecordRow {
  id: string;
  employee_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  notes: string | null;
}

export interface HolidayRow {
  id: string;
  holiday_date: string;
  name: string;
  holiday_type: string;
}

export interface ShortLeaveCellRow {
  employee_id: string;
  leave_date: string;
  hours: number;
}

export interface MonthlyAttendanceBundle {
  employees: Employee[];
  records: AttendanceRecordRow[];
  holidays: HolidayRow[];
  weeklyOffDays: number[];
  shortLeaves: ShortLeaveCellRow[];
  isLocked: boolean;
  lockReason: LockReason;
}

export async function getMonthlyAttendanceBundle(
  year: number,
  month: number
): Promise<MonthlyAttendanceBundle> {
  const supabase = await createClient();
  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDate = `${year}-${mm}-01`;
  const endDate = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;

  const [empRes, recRes, holRes, woRes, lockRes, slRes] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .eq("status", "active")
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_records")
      .select("id, employee_id, attendance_date, status, notes")
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate),
    supabase
      .from("holidays")
      .select("id, holiday_date, name, holiday_type")
      .gte("holiday_date", startDate)
      .lte("holiday_date", endDate),
    supabase
      .from("weekly_off_settings")
      .select("day_of_week, is_weekly_off")
      .eq("is_weekly_off", true),
    supabase
      .from("attendance_locks")
      .select("is_locked")
      .eq("year", year)
      .eq("month", month)
      .maybeSingle(),
    supabase
      .from("short_leave_records")
      .select("employee_id, leave_date, hours")
      .gte("leave_date", startDate)
      .lte("leave_date", endDate),
  ]);

  if (empRes.error) {
    throw new Error(`Failed to load employees: ${empRes.error.message}`);
  }
  if (recRes.error) {
    throw new Error(`Failed to load attendance: ${recRes.error.message}`);
  }

  const lockState = resolveMonthLockState({
    year,
    month,
    lockRecord: lockRes.data as { is_locked: boolean } | null,
  });

  return {
    employees: (empRes.data ?? []) as Employee[],
    records: (recRes.data ?? []) as AttendanceRecordRow[],
    holidays: (holRes.data ?? []) as HolidayRow[],
    weeklyOffDays: (woRes.data ?? []).map((w) => w.day_of_week as number),
    shortLeaves: (slRes.data ?? []).map((s) => ({
      employee_id: s.employee_id as string,
      leave_date: s.leave_date as string,
      hours: Number(s.hours),
    })),
    isLocked: lockState.isLocked,
    lockReason: lockState.reason,
  };
}
