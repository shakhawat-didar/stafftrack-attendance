import test from "node:test";
import assert from "node:assert/strict";
import {
  getDaysInMonth,
  isValidAttendanceStatus,
  resolveCellDisplay,
} from "../src/lib/attendance/calendar.ts";
import { resolveMonthLockState } from "../src/lib/attendance/lock.ts";

test("getDaysInMonth returns accurate day counts and weekdays", () => {
  const febLeap = getDaysInMonth(2024, 2);
  assert.equal(febLeap.length, 29);
  assert.equal(febLeap[0].dateStr, "2024-02-01");
  assert.equal(febLeap[0].weekdayShort, "Thu");

  const febNonLeap = getDaysInMonth(2025, 2);
  assert.equal(febNonLeap.length, 28);
});

test("resolveCellDisplay falls back to H and WO when no explicit record exists", () => {
  const holidayCell = resolveCellDisplay({
    holidayName: "Victory Day",
    isWeeklyOff: false,
  });
  assert.equal(holidayCell.displayStatus, "H");
  assert.equal(holidayCell.isExplicitRecord, false);
  assert.equal(holidayCell.isHoliday, true);

  const woCell = resolveCellDisplay({
    isWeeklyOff: true,
  });
  assert.equal(woCell.displayStatus, "WO");
  assert.equal(woCell.isWeeklyOff, true);
});

test("resolveCellDisplay allows Present on a Holiday while preserving holiday designation", () => {
  const presentOnHoliday = resolveCellDisplay({
    recordStatus: "P",
    holidayName: "Independence Day",
    isWeeklyOff: false,
  });
  assert.equal(presentOnHoliday.displayStatus, "P");
  assert.equal(presentOnHoliday.isExplicitRecord, true);
  assert.equal(presentOnHoliday.isHoliday, true);
  assert.equal(presentOnHoliday.holidayName, "Independence Day");
});

test("isValidAttendanceStatus accepts all 8 codes and rejects invalid ones", () => {
  for (const code of ["P", "A", "CL", "SL", "SH", "HD", "WO", "H"]) {
    assert.equal(isValidAttendanceStatus(code), true);
  }
  assert.equal(isValidAttendanceStatus("XX"), false);
});

test("resolveMonthLockState auto-locks 1 full day after month end unless explicitly unlocked", () => {
  // Nov 2026 ends Nov 30.
  // On Dec 1, 2026 (1 day after month end = grace day) -> open
  assert.deepEqual(
    resolveMonthLockState({
      year: 2026,
      month: 11,
      lockRecord: null,
      now: new Date("2026-12-01T12:00:00Z"),
    }),
    { isLocked: false, reason: "open" }
  );

  // On Dec 2, 2026 (> 1 day after month end) -> auto_locked
  assert.deepEqual(
    resolveMonthLockState({
      year: 2026,
      month: 11,
      lockRecord: null,
      now: new Date("2026-12-02T00:00:00Z"),
    }),
    { isLocked: true, reason: "auto_locked" }
  );

  // Explicit unlock overrides auto-lock
  assert.deepEqual(
    resolveMonthLockState({
      year: 2026,
      month: 11,
      lockRecord: { is_locked: false },
      now: new Date("2026-12-19T00:00:00Z"),
    }),
    { isLocked: false, reason: "explicit_unlock" }
  );

  // Explicit lock locks even current month
  assert.deepEqual(
    resolveMonthLockState({
      year: 2026,
      month: 12,
      lockRecord: { is_locked: true },
      now: new Date("2026-12-19T00:00:00Z"),
    }),
    { isLocked: true, reason: "explicit_lock" }
  );
});
