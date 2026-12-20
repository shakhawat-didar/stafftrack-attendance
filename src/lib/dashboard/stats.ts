import type { AttendanceStatus, Employee } from "@/types";
import type { AttendanceRecordRow } from "@/lib/attendance/queries";
import type { LeaveYearRow } from "@/lib/leave/queries";

export interface TodaySummary {
  totalActiveEmployees: number;
  presentToday: number;
  absentToday: number;
  onClToday: number;
  onSlToday: number;
  onShortLeaveToday: number;
  attendancePercentage: number;
}

export function computeTodaySummary(
  activeEmployees: Employee[],
  todayRecords: AttendanceRecordRow[]
): TodaySummary {
  const activeIds = new Set(activeEmployees.map((e) => e.id));
  const totalActiveEmployees = activeEmployees.length;

  let presentToday = 0;
  let absentToday = 0;
  let onClToday = 0;
  let onSlToday = 0;
  let onShortLeaveToday = 0;

  for (const r of todayRecords) {
    if (!activeIds.has(r.employee_id)) continue;
    switch (r.status) {
      case "P":
      case "HD":
        presentToday++;
        break;
      case "A":
        absentToday++;
        break;
      case "CL":
        onClToday++;
        break;
      case "SL":
        onSlToday++;
        break;
      case "SH":
        presentToday++;
        onShortLeaveToday++;
        break;
      default:
        break;
    }
  }

  const attendancePercentage =
    totalActiveEmployees > 0
      ? Number(((presentToday / totalActiveEmployees) * 100).toFixed(1))
      : 0;

  return {
    totalActiveEmployees,
    presentToday,
    absentToday,
    onClToday,
    onSlToday,
    onShortLeaveToday,
    attendancePercentage,
  };
}

export interface StatusCountBar {
  status: AttendanceStatus;
  label: string;
  count: number;
  colorClass: string;
}

export function computeMonthlyChartSeries(
  monthRecords: AttendanceRecordRow[]
): StatusCountBar[] {
  const counts: Record<AttendanceStatus, number> = {
    P: 0,
    A: 0,
    CL: 0,
    SL: 0,
    SH: 0,
    HD: 0,
    WO: 0,
    H: 0,
  };

  for (const r of monthRecords) {
    counts[r.status] = (counts[r.status] ?? 0) + 1;
  }

  return [
    { status: "P", label: "Present", count: counts.P, colorClass: "bg-emerald-500" },
    { status: "A", label: "Absent", count: counts.A, colorClass: "bg-rose-500" },
    { status: "CL", label: "Casual Leave", count: counts.CL, colorClass: "bg-sky-500" },
    { status: "SL", label: "Sick Leave", count: counts.SL, colorClass: "bg-amber-500" },
    { status: "SH", label: "Short Leave", count: counts.SH, colorClass: "bg-indigo-500" },
    { status: "HD", label: "Half Day", count: counts.HD, colorClass: "bg-purple-500" },
  ];
}

export interface LeaveSummaryTotals {
  totalClUsed: number;
  totalSlUsed: number;
  totalShortLeaveHours: number;
}

export function computeLeaveSummary(
  leaveYears: LeaveYearRow[]
): LeaveSummaryTotals {
  let totalClUsed = 0;
  let totalSlUsed = 0;
  let totalShortLeaveHours = 0;

  for (const ly of leaveYears) {
    totalClUsed += ly.cl_used;
    totalSlUsed += ly.sl_used;
    totalShortLeaveHours += ly.short_leave_hours;
  }

  return {
    totalClUsed: Number(totalClUsed.toFixed(2)),
    totalSlUsed: Number(totalSlUsed.toFixed(2)),
    totalShortLeaveHours: Number(totalShortLeaveHours.toFixed(2)),
  };
}

export interface StaffOverviewRow {
  employee: Employee;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  attendancePct: number;
}

export function computeStaffOverview(
  employees: Employee[],
  monthRecords: AttendanceRecordRow[]
): StaffOverviewRow[] {
  const byEmp = new Map<string, AttendanceRecordRow[]>();
  for (const r of monthRecords) {
    const arr = byEmp.get(r.employee_id) ?? [];
    arr.push(r);
    byEmp.set(r.employee_id, arr);
  }

  return employees.map((emp) => {
    const recs = byEmp.get(emp.id) ?? [];
    let presentDays = 0;
    let absentDays = 0;
    let leaveDays = 0;

    for (const r of recs) {
      if (r.status === "P" || r.status === "HD" || r.status === "SH") {
        presentDays++;
      } else if (r.status === "A") {
        absentDays++;
      } else if (r.status === "CL" || r.status === "SL") {
        leaveDays++;
      }
    }

    const workingMarked = presentDays + absentDays + leaveDays;
    const attendancePct =
      workingMarked > 0
        ? Number(((presentDays / workingMarked) * 100).toFixed(1))
        : 0;

    return {
      employee: emp,
      presentDays,
      absentDays,
      leaveDays,
      attendancePct,
    };
  });
}
