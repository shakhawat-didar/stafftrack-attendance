import {
  ANNUAL_CL_ALLOCATION,
  ANNUAL_SL_ALLOCATION,
  SHORT_LEAVE_HOURS_PER_CL,
} from "../leave/engine.ts";
import { getDaysInMonth, resolveCellDisplay } from "../attendance/calendar.ts";
import type { AttendanceRecordRow, HolidayRow } from "@/lib/attendance/queries";
import type { LeaveYearRow, ShortLeaveRow } from "@/lib/leave/queries";
import type { AttendanceStatus, Employee } from "@/types";

export interface DailyReportCell {
  dateStr: string;
  dayLabel: string;
  weekdayShort: string;
  status: AttendanceStatus | null;
  shortLeaveHours?: number;
  isHoliday: boolean;
  holidayName?: string;
  isWeeklyOff: boolean;
}

export interface MonthlyReportRow {
  employeeId: string;
  employeeName: string;
  controlNumber: string;
  department: string;
  dailyStatuses: DailyReportCell[];
  presentDays: number;
  absentDays: number;
  clUsedInMonth: number;
  slUsedInMonth: number;
  shortLeaveHoursInMonth: number;
  shortLeaveClEquivalent: number;
  remainingCl: number;
  remainingSl: number;
  attendancePercentage: number;
}

export function buildMonthlyReportRows(params: {
  employees: Employee[];
  records: AttendanceRecordRow[];
  shortLeaves: ShortLeaveRow[];
  leaveYears: LeaveYearRow[];
  year?: number;
  month?: number;
  holidays?: HolidayRow[];
  weeklyOffDays?: number[];
}): MonthlyReportRow[] {
  const lyMap = new Map(params.leaveYears.map((ly) => [ly.employee_id, ly]));

  const days =
    params.year && params.month
      ? getDaysInMonth(params.year, params.month)
      : [];
  const holidayMap = new Map(
    (params.holidays ?? []).map((h) => [h.holiday_date, h.name])
  );
  const weeklyOffSet = new Set(params.weeklyOffDays ?? []);

  const recByEmp = new Map<string, AttendanceRecordRow[]>();
  const recMap = new Map<string, AttendanceRecordRow>();
  for (const r of params.records) {
    const arr = recByEmp.get(r.employee_id) ?? [];
    arr.push(r);
    recByEmp.set(r.employee_id, arr);
    recMap.set(`${r.employee_id}:${r.attendance_date}`, r);
  }

  const slHoursByEmp = new Map<string, number>();
  const slHoursByDate = new Map<string, number>();
  for (const sl of params.shortLeaves) {
    slHoursByEmp.set(
      sl.employee_id,
      Number(((slHoursByEmp.get(sl.employee_id) ?? 0) + sl.hours).toFixed(2))
    );
    const key = `${sl.employee_id}:${sl.leave_date}`;
    slHoursByDate.set(
      key,
      Number(((slHoursByDate.get(key) ?? 0) + sl.hours).toFixed(2))
    );
  }

  return params.employees.map((emp) => {
    const recs = recByEmp.get(emp.id) ?? [];
    let presentDays = 0;
    let absentDays = 0;
    let clUsedInMonth = 0;
    let slUsedInMonth = 0;

    for (const r of recs) {
      if (r.status === "P" || r.status === "HD" || r.status === "SH") {
        presentDays++;
      } else if (r.status === "A") absentDays++;
      else if (r.status === "CL") clUsedInMonth++;
      else if (r.status === "SL") slUsedInMonth++;
    }

    const shortLeaveHoursInMonth = slHoursByEmp.get(emp.id) ?? 0;
    const shortLeaveClEquivalent = Math.floor(
      shortLeaveHoursInMonth / SHORT_LEAVE_HOURS_PER_CL
    );

    const ly = lyMap.get(emp.id);
    const remainingCl = Number(
      ((ly?.cl_allocated ?? ANNUAL_CL_ALLOCATION) - (ly?.cl_used ?? 0)).toFixed(
        2
      )
    );
    const remainingSl = Number(
      ((ly?.sl_allocated ?? ANNUAL_SL_ALLOCATION) - (ly?.sl_used ?? 0)).toFixed(
        2
      )
    );

    const workingDays = presentDays + absentDays + clUsedInMonth + slUsedInMonth;
    const attendancePercentage =
      workingDays > 0
        ? Number(((presentDays / workingDays) * 100).toFixed(1))
        : 0;

    const dailyStatuses: DailyReportCell[] = days.map((d) => {
      const rec = recMap.get(`${emp.id}:${d.dateStr}`);
      const holidayName = holidayMap.get(d.dateStr);
      const isWo = weeklyOffSet.has(d.dayOfWeek);
      const cell = resolveCellDisplay({
        recordStatus: rec?.status,
        holidayName,
        isWeeklyOff: isWo,
      });
      return {
        dateStr: d.dateStr,
        dayLabel: d.dayLabel,
        weekdayShort: d.weekdayShort,
        status: cell.displayStatus,
        shortLeaveHours: slHoursByDate.get(`${emp.id}:${d.dateStr}`),
        isHoliday: cell.isHoliday,
        holidayName: cell.holidayName,
        isWeeklyOff: cell.isWeeklyOff,
      };
    });

    return {
      employeeId: emp.id,
      employeeName: emp.full_name,
      controlNumber: emp.control_number,
      department: emp.department,
      dailyStatuses,
      presentDays,
      absentDays,
      clUsedInMonth,
      slUsedInMonth,
      shortLeaveHoursInMonth,
      shortLeaveClEquivalent,
      remainingCl,
      remainingSl,
      attendancePercentage,
    };
  });
}

export interface MonthlyBreakdownCell {
  month: number;
  present: number;
  absent: number;
  leave: number;
}

export interface YearlyReportRow {
  employeeId: string;
  employeeName: string;
  controlNumber: string;
  department: string;
  monthlyBreakdown: MonthlyBreakdownCell[];
  totalPresentDays: number;
  totalAbsentDays: number;
  totalClUsed: number;
  totalSlUsed: number;
  totalShortLeaveHours: number;
  shortLeaveClDeductions: number;
  remainingCl: number;
  remainingSl: number;
  attendancePercentage: number;
}

export function buildYearlyReportRows(params: {
  employees: Employee[];
  records: AttendanceRecordRow[];
  shortLeaves: ShortLeaveRow[];
  leaveYears: LeaveYearRow[];
}): YearlyReportRow[] {
  const lyMap = new Map(params.leaveYears.map((ly) => [ly.employee_id, ly]));

  const recByEmp = new Map<string, AttendanceRecordRow[]>();
  for (const r of params.records) {
    const arr = recByEmp.get(r.employee_id) ?? [];
    arr.push(r);
    recByEmp.set(r.employee_id, arr);
  }

  const slHoursByEmp = new Map<string, number>();
  for (const sl of params.shortLeaves) {
    slHoursByEmp.set(
      sl.employee_id,
      Number(((slHoursByEmp.get(sl.employee_id) ?? 0) + sl.hours).toFixed(2))
    );
  }

  return params.employees.map((emp) => {
    const breakdown: MonthlyBreakdownCell[] = Array.from(
      { length: 12 },
      (_, idx) => ({
        month: idx + 1,
        present: 0,
        absent: 0,
        leave: 0,
      })
    );

    const recs = recByEmp.get(emp.id) ?? [];
    let totalPresentDays = 0;
    let totalAbsentDays = 0;
    let attClCount = 0;
    let attSlCount = 0;

    for (const r of recs) {
      const mIdx = Number(r.attendance_date.slice(5, 7)) - 1;
      const cell = breakdown[mIdx];
      if (!cell) continue;

      if (r.status === "P" || r.status === "HD" || r.status === "SH") {
        cell.present++;
        totalPresentDays++;
      } else if (r.status === "A") {
        cell.absent++;
        totalAbsentDays++;
      } else if (r.status === "CL") {
        cell.leave++;
        attClCount++;
      } else if (r.status === "SL") {
        cell.leave++;
        attSlCount++;
      }
    }

    const ly = lyMap.get(emp.id);
    const totalClUsed = ly ? ly.cl_used : attClCount;
    const totalSlUsed = ly ? ly.sl_used : attSlCount;
    const totalShortLeaveHours = slHoursByEmp.get(emp.id) ?? 0;
    const shortLeaveClDeductions = ly
      ? ly.short_leave_cl_deducted
      : Math.floor(totalShortLeaveHours / SHORT_LEAVE_HOURS_PER_CL);

    const remainingCl = Number(
      ((ly?.cl_allocated ?? ANNUAL_CL_ALLOCATION) - totalClUsed).toFixed(2)
    );
    const remainingSl = Number(
      ((ly?.sl_allocated ?? ANNUAL_SL_ALLOCATION) - totalSlUsed).toFixed(2)
    );

    const workingDays =
      totalPresentDays + totalAbsentDays + attClCount + attSlCount;
    const attendancePercentage =
      workingDays > 0
        ? Number(((totalPresentDays / workingDays) * 100).toFixed(1))
        : 0;

    return {
      employeeId: emp.id,
      employeeName: emp.full_name,
      controlNumber: emp.control_number,
      department: emp.department,
      monthlyBreakdown: breakdown,
      totalPresentDays,
      totalAbsentDays,
      totalClUsed,
      totalSlUsed,
      totalShortLeaveHours,
      shortLeaveClDeductions,
      remainingCl,
      remainingSl,
      attendancePercentage,
    };
  });
}
