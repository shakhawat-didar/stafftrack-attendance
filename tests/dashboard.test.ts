import test from "node:test";
import assert from "node:assert/strict";
import {
  computeLeaveSummary,
  computeMonthlyChartSeries,
  computeStaffOverview,
  computeTodaySummary,
} from "../src/lib/dashboard/stats.ts";
import type { Employee } from "../src/types/index.ts";
import type { AttendanceRecordRow } from "../src/lib/attendance/queries.ts";
import type { LeaveYearRow } from "../src/lib/leave/queries.ts";

const EMP_1: Employee = {
  id: "e1",
  control_number: "ST-001",
  full_name: "Rahim",
  avatar_url: null,
  department: "Ops",
  designation: "Lead",
  joining_date: "2024-01-01",
  status: "active",
  created_by: null,
  created_at: "",
  updated_at: "",
};

const EMP_2: Employee = {
  ...EMP_1,
  id: "e2",
  control_number: "ST-002",
  full_name: "Karim",
};

test("computeTodaySummary calculates counts and percentage accurately", () => {
  const todayRecords: AttendanceRecordRow[] = [
    { id: "1", employee_id: "e1", attendance_date: "2026-12-16", status: "P", notes: null },
    { id: "2", employee_id: "e2", attendance_date: "2026-12-16", status: "CL", notes: null },
  ];

  const summary = computeTodaySummary([EMP_1, EMP_2], todayRecords);
  assert.equal(summary.totalActiveEmployees, 2);
  assert.equal(summary.presentToday, 1);
  assert.equal(summary.onClToday, 1);
  assert.equal(summary.attendancePercentage, 50);

  const shRecords: AttendanceRecordRow[] = [
    { id: "1", employee_id: "e1", attendance_date: "2026-12-16", status: "SH", notes: "2h" },
  ];
  const shSummary = computeTodaySummary([EMP_1], shRecords);
  assert.equal(shSummary.presentToday, 1);
  assert.equal(shSummary.onShortLeaveToday, 1);
  assert.equal(shSummary.attendancePercentage, 100);
});

test("computeMonthlyChartSeries and computeStaffOverview aggregate records", () => {
  const monthRecords: AttendanceRecordRow[] = [
    { id: "1", employee_id: "e1", attendance_date: "2026-12-01", status: "P", notes: null },
    { id: "2", employee_id: "e1", attendance_date: "2026-12-02", status: "A", notes: null },
    { id: "3", employee_id: "e2", attendance_date: "2026-12-01", status: "SL", notes: null },
  ];

  const series = computeMonthlyChartSeries(monthRecords);
  assert.equal(series.find((b) => b.status === "P")?.count, 1);
  assert.equal(series.find((b) => b.status === "A")?.count, 1);
  assert.equal(series.find((b) => b.status === "SL")?.count, 1);

  const overview = computeStaffOverview([EMP_1, EMP_2], monthRecords);
  assert.equal(overview[0].presentDays, 1);
  assert.equal(overview[0].absentDays, 1);
  assert.equal(overview[0].attendancePct, 50);
});

test("computeLeaveSummary sums CL, SL, and short leave hours", () => {
  const lys: LeaveYearRow[] = [
    {
      id: "1",
      employee_id: "e1",
      year: 2026,
      cl_allocated: 10,
      cl_used: 3,
      sl_allocated: 14,
      sl_used: 2,
      short_leave_hours: 4,
      short_leave_cl_deducted: 0,
      pending_cl_deduction: 0,
    },
    {
      id: "2",
      employee_id: "e2",
      year: 2026,
      cl_allocated: 10,
      cl_used: 1,
      sl_allocated: 14,
      sl_used: 0,
      short_leave_hours: 2,
      short_leave_cl_deducted: 0,
      pending_cl_deduction: 0,
    },
  ];

  const totals = computeLeaveSummary(lys);
  assert.equal(totals.totalClUsed, 4);
  assert.equal(totals.totalSlUsed, 2);
  assert.equal(totals.totalShortLeaveHours, 6);
});
