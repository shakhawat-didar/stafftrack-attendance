import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMonthlyReportRows,
  buildYearlyReportRows,
} from "../src/lib/reports/calculations.ts";
import type { Employee } from "../src/types/index.ts";
import type { AttendanceRecordRow } from "../src/lib/attendance/queries.ts";
import type { LeaveYearRow, ShortLeaveRow } from "../src/lib/leave/queries.ts";

const EMP: Employee = {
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

test("buildMonthlyReportRows matches attendance, short leave, and leave balance records", () => {
  const records: AttendanceRecordRow[] = [
    { id: "1", employee_id: "e1", attendance_date: "2026-03-01", status: "P", notes: null },
    { id: "2", employee_id: "e1", attendance_date: "2026-03-02", status: "P", notes: null },
    { id: "3", employee_id: "e1", attendance_date: "2026-03-03", status: "A", notes: null },
    { id: "4", employee_id: "e1", attendance_date: "2026-03-04", status: "CL", notes: null },
  ];

  const shortLeaves: ShortLeaveRow[] = [
    { id: "s1", employee_id: "e1", leave_date: "2026-03-05", year: 2026, hours: 8, reason: null, created_at: "" },
  ];

  const leaveYears: LeaveYearRow[] = [
    {
      id: "ly1",
      employee_id: "e1",
      year: 2026,
      cl_allocated: 10,
      cl_used: 2,
      sl_allocated: 14,
      sl_used: 0,
      short_leave_hours: 0,
      short_leave_cl_deducted: 1,
      pending_cl_deduction: 0,
    },
  ];

  const rows = buildMonthlyReportRows({
    employees: [EMP],
    records,
    shortLeaves,
    leaveYears,
    year: 2026,
    month: 3,
    holidays: [{ id: "h1", holiday_date: "2026-03-26", name: "Independence Day", holiday_type: "government" }],
    weeklyOffDays: [5],
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].dailyStatuses.length, 31);
  assert.equal(rows[0].dailyStatuses[0].status, "P");
  assert.equal(rows[0].dailyStatuses[2].status, "A");
  assert.equal(rows[0].dailyStatuses[3].status, "CL");
  assert.equal(rows[0].dailyStatuses[25].status, "H"); // March 26 Independence Day
  assert.equal(rows[0].presentDays, 2);
  assert.equal(rows[0].absentDays, 1);
  assert.equal(rows[0].clUsedInMonth, 1);
  assert.equal(rows[0].shortLeaveHoursInMonth, 8);
  assert.equal(rows[0].shortLeaveClEquivalent, 1);
  assert.equal(rows[0].remainingCl, 8);
  assert.equal(rows[0].remainingSl, 14);
  assert.equal(rows[0].attendancePercentage, 50);
});

test("buildYearlyReportRows builds 12-month breakdown and yearly totals", () => {
  const records: AttendanceRecordRow[] = [
    { id: "1", employee_id: "e1", attendance_date: "2026-01-10", status: "P", notes: null },
    { id: "2", employee_id: "e1", attendance_date: "2026-02-10", status: "P", notes: null },
    { id: "3", employee_id: "e1", attendance_date: "2026-02-11", status: "A", notes: null },
  ];

  const rows = buildYearlyReportRows({
    employees: [EMP],
    records,
    shortLeaves: [],
    leaveYears: [],
  });

  assert.equal(rows[0].monthlyBreakdown[0].present, 1); // Jan
  assert.equal(rows[0].monthlyBreakdown[1].present, 1); // Feb
  assert.equal(rows[0].monthlyBreakdown[1].absent, 1); // Feb
  assert.equal(rows[0].totalPresentDays, 2);
  assert.equal(rows[0].totalAbsentDays, 1);
  assert.equal(rows[0].attendancePercentage, 66.7);
});
