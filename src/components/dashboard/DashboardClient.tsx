"use client";

import { useMemo, useState } from "react";
import {
  computeLeaveSummary,
  computeMonthlyChartSeries,
  computeStaffOverview,
  computeTodaySummary,
} from "@/lib/dashboard/stats";
import type { RecentUpdateRow } from "@/lib/dashboard/queries";
import type { AttendanceRecordRow } from "@/lib/attendance/queries";
import type { HolidayRecord } from "@/lib/holidays/queries";
import type { LeaveYearRow } from "@/lib/leave/queries";
import { EmployeeAvatar } from "@/components/staff/EmployeeAvatar";
import { formatDateDisplay } from "@/lib/date";
import type { Employee } from "@/types";

interface DashboardClientProps {
  todayStr: string;
  year: number;
  month: number;
  employees: Employee[];
  departments: string[];
  todayRecords: AttendanceRecordRow[];
  monthRecords: AttendanceRecordRow[];
  leaveYears: LeaveYearRow[];
  upcomingHolidays: HolidayRecord[];
  recentUpdates: RecentUpdateRow[];
  userName: string;
  roleLabel: string;
}

export function DashboardClient({
  todayStr,
  year,
  month,
  employees,
  departments,
  todayRecords,
  monthRecords,
  leaveYears,
  upcomingHolidays,
  recentUpdates,
  userName,
  roleLabel,
}: DashboardClientProps) {
  const [department, setDepartment] = useState("all");

  const filteredEmployees = useMemo(
    () =>
      department === "all"
        ? employees
        : employees.filter((e) => e.department === department),
    [employees, department]
  );

  const filteredEmpIds = useMemo(
    () => new Set(filteredEmployees.map((e) => e.id)),
    [filteredEmployees]
  );

  const filteredTodayRecords = useMemo(
    () => todayRecords.filter((r) => filteredEmpIds.has(r.employee_id)),
    [todayRecords, filteredEmpIds]
  );

  const filteredMonthRecords = useMemo(
    () => monthRecords.filter((r) => filteredEmpIds.has(r.employee_id)),
    [monthRecords, filteredEmpIds]
  );

  const filteredLeaveYears = useMemo(
    () => leaveYears.filter((ly) => filteredEmpIds.has(ly.employee_id)),
    [leaveYears, filteredEmpIds]
  );

  const summary = useMemo(
    () => computeTodaySummary(filteredEmployees, filteredTodayRecords),
    [filteredEmployees, filteredTodayRecords]
  );

  const monthlyChart = useMemo(
    () => computeMonthlyChartSeries(filteredMonthRecords),
    [filteredMonthRecords]
  );

  const leaveSummary = useMemo(
    () => computeLeaveSummary(filteredLeaveYears),
    [filteredLeaveYears]
  );

  const staffOverview = useMemo(
    () => computeStaffOverview(filteredEmployees, filteredMonthRecords),
    [filteredEmployees, filteredMonthRecords]
  );

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [employees]);

  const maxChartCount = Math.max(1, ...monthlyChart.map((b) => b.count));
  const maxLeaveMetric = Math.max(
    1,
    leaveSummary.totalClUsed,
    leaveSummary.totalSlUsed,
    leaveSummary.totalShortLeaveHours
  );

  const kpiCards = [
    { label: "Active Employees", value: summary.totalActiveEmployees, tone: "text-[#0f2942]" },
    { label: "Present Today", value: summary.presentToday, tone: "text-emerald-700" },
    { label: "Absent Today", value: summary.absentToday, tone: "text-rose-700" },
    { label: "On CL Today", value: summary.onClToday, tone: "text-sky-700" },
    { label: "On SL Today", value: summary.onSlToday, tone: "text-amber-700" },
    { label: "Short Leave Today", value: summary.onShortLeaveToday, tone: "text-indigo-700" },
    { label: "Today's Attendance", value: `${summary.attendancePercentage}%`, tone: "text-[#0d9488]" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Welcome, {userName} ({roleLabel}) · Today:{" "}
            {formatDateDisplay(todayStr)}
          </p>
        </div>

        <select
          aria-label="Filter by Department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-2 text-2xl font-bold ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Monthly Attendance Breakdown ({year}-{String(month).padStart(2, "0")})
          </h2>
          <div className="mt-4 space-y-3">
            {monthlyChart.map((bar) => (
              <div key={bar.status} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {bar.label} ({bar.status})
                  </span>
                  <span className="font-semibold text-slate-900">
                    {bar.count}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${bar.colorClass}`}
                    style={{
                      width: `${Math.round((bar.count / maxChartCount) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Leave Summary ({year})
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Casual Leave Used (Days)
                </span>
                <span className="font-semibold text-sky-700">
                  {leaveSummary.totalClUsed}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-sky-500"
                  style={{
                    width: `${Math.round((leaveSummary.totalClUsed / maxLeaveMetric) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Sick Leave Used (Days)
                </span>
                <span className="font-semibold text-amber-700">
                  {leaveSummary.totalSlUsed}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-amber-500"
                  style={{
                    width: `${Math.round((leaveSummary.totalSlUsed / maxLeaveMetric) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Accumulated Short Leave (Hours)
                </span>
                <span className="font-semibold text-indigo-700">
                  {leaveSummary.totalShortLeaveHours}h
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{
                    width: `${Math.round((leaveSummary.totalShortLeaveHours / maxLeaveMetric) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Holidays & Recent Updates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Upcoming Holidays
          </h2>
          {upcomingHolidays.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No upcoming holidays scheduled.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {upcomingHolidays.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-800">{h.name}</p>
                    <p className="text-xs capitalize text-slate-500">
                      {h.holiday_type}
                    </p>
                  </div>
                  <span className="rounded-md bg-teal-50 px-2.5 py-1 font-mono text-xs font-medium text-teal-800">
                    {formatDateDisplay(h.holiday_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Recent Attendance Updates
          </h2>
          {recentUpdates.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No attendance updates recorded yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {recentUpdates.map((u) => (
                <li
                  key={u.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-800">
                      {employeeMap.get(u.employee_id)?.full_name ?? "Employee"}
                    </p>
                    <p className="text-xs text-slate-500">
                      Date: {formatDateDisplay(u.attendance_date)}
                    </p>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                    {u.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Staff-wise Attendance Overview */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Staff-wise Attendance Overview (This Month)
          </h2>
        </div>
        {staffOverview.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No active staff in this department.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-right">Present</th>
                  <th className="px-4 py-3 text-right">Absent</th>
                  <th className="px-4 py-3 text-right">Leave</th>
                  <th className="px-4 py-3 text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffOverview.slice(0, 15).map((row) => (
                  <tr key={row.employee.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <EmployeeAvatar
                          name={row.employee.full_name}
                          avatarUrl={row.employee.avatar_url}
                          size="sm"
                        />
                        <div>
                          <p className="font-medium text-slate-900">
                            {row.employee.full_name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {row.employee.control_number}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {row.employee.department}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-emerald-700">
                      {row.presentDays}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-rose-700">
                      {row.absentDays}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-sky-700">
                      {row.leaveDays}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-[#0f2942]">
                      {row.attendancePct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
