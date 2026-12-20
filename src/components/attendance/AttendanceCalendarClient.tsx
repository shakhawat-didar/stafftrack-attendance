"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_META,
  getDaysInMonth,
  resolveCellDisplay,
} from "@/lib/attendance/calendar";
import type {
  AttendanceRecordRow,
  HolidayRow,
  ShortLeaveCellRow,
} from "@/lib/attendance/queries";
import { filterEmployees } from "@/lib/employees/validation";
import {
  bulkUpsertAttendanceAction,
  toggleAttendanceMonthLockAction,
  upsertAttendanceAction,
} from "@/app/(dashboard)/attendance/actions";
import type { LockReason } from "@/lib/attendance/lock";
import { EmployeeAvatar } from "@/components/staff/EmployeeAvatar";
import { formatDateDisplay } from "@/lib/date";
import type { AttendanceStatus, Employee } from "@/types";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface AttendanceCalendarClientProps {
  year: number;
  month: number;
  employees: Employee[];
  departments: string[];
  records: AttendanceRecordRow[];
  holidays: HolidayRow[];
  weeklyOffDays: number[];
  shortLeaves: ShortLeaveCellRow[];
  isLocked: boolean;
  lockReason: LockReason;
  canEdit: boolean;
  canManageLock: boolean;
}

export function AttendanceCalendarClient({
  year,
  month,
  employees,
  departments,
  records,
  holidays,
  weeklyOffDays,
  shortLeaves,
  isLocked,
  lockReason,
  canEdit,
  canManageLock,
}: AttendanceCalendarClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [activeCell, setActiveCell] = useState<{
    employeeId: string;
    dateStr: string;
  } | null>(null);
  const [shortLeaveModal, setShortLeaveModal] = useState<{
    employeeId: string;
    employeeName: string;
    dateStr: string;
  } | null>(null);
  const [shortLeaveHours, setShortLeaveHours] = useState("2");
  const [shortLeaveNote, setShortLeaveNote] = useState("");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [bulkDate, setBulkDate] = useState<string>("");
  const [bulkStatus, setBulkStatus] = useState<AttendanceStatus>("P");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const days = useMemo(() => getDaysInMonth(year, month), [year, month]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, HolidayRow>();
    for (const h of holidays) {
      map.set(h.holiday_date, h);
    }
    return map;
  }, [holidays]);

  const weeklyOffSet = useMemo(
    () => new Set(weeklyOffDays),
    [weeklyOffDays]
  );

  const recordMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    for (const r of records) {
      map.set(`${r.employee_id}:${r.attendance_date}`, r.status);
    }
    return map;
  }, [records]);

  const shortLeaveHoursMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const sl of shortLeaves) {
      const key = `${sl.employee_id}:${sl.leave_date}`;
      map.set(key, Number(((map.get(key) ?? 0) + sl.hours).toFixed(2)));
    }
    for (const r of records) {
      if (r.status === "SH" && r.notes) {
        const key = `${r.employee_id}:${r.attendance_date}`;
        if (!map.has(key)) {
          const match = /(\d+(?:\.\d+)?)\s*h/i.exec(r.notes);
          if (match) map.set(key, Number(match[1]));
        }
      }
    }
    return map;
  }, [shortLeaves, records]);

  const filteredEmployees = useMemo(
    () =>
      filterEmployees(employees, {
        query,
        department,
        status: "active",
      }),
    [employees, query, department]
  );

  const editable = canEdit && !isLocked;

  function navigateMonth(nextYear: number, nextMonth: number) {
    setActiveCell(null);
    setSelectedEmployeeIds([]);
    router.push(`/attendance?year=${nextYear}&month=${nextMonth}`);
  }

  async function handleCellSelect(
    employeeId: string,
    employeeName: string,
    attendanceDate: string,
    status: AttendanceStatus
  ) {
    if (status === "SH") {
      setActiveCell(null);
      setShortLeaveHours("2");
      setShortLeaveNote("");
      setShortLeaveModal({ employeeId, employeeName, dateStr: attendanceDate });
      return;
    }

    setSaving(true);
    setFeedback(null);
    setActiveCell(null);
    try {
      const res = await upsertAttendanceAction({
        employeeId,
        attendanceDate,
        status,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "Failed to update attendance.",
        });
      } else {
        setFeedback({
          type: "success",
          text: `Saved ${status} for ${formatDateDisplay(attendanceDate)}.`,
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleShortLeaveSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!shortLeaveModal) return;
    const hours = Number(shortLeaveHours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 8) {
      setFeedback({
        type: "error",
        text: "Short leave hours must be between 0.5 and 8.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await upsertAttendanceAction({
        employeeId: shortLeaveModal.employeeId,
        attendanceDate: shortLeaveModal.dateStr,
        status: "SH",
        shortLeaveHours: hours,
        notes: shortLeaveNote,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "Failed to save short leave.",
        });
      } else {
        const msg = `Saved Present + ${hours}h Short Leave for ${shortLeaveModal.employeeName} (${formatDateDisplay(shortLeaveModal.dateStr)}).`;
        setFeedback({
          type: "success",
          text: res.warning ? `${msg} ${res.warning}` : msg,
        });
        setShortLeaveModal(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkUpdate() {
    const targetDate = bulkDate || days[0]?.dateStr;
    if (!targetDate || selectedEmployeeIds.length === 0) {
      setFeedback({
        type: "error",
        text: "Select at least one employee and a date for bulk update.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await bulkUpsertAttendanceAction({
        employeeIds: selectedEmployeeIds,
        attendanceDates: [targetDate],
        status: bulkStatus,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "Bulk update failed.",
        });
      } else {
        setFeedback({
          type: "success",
          text: `Bulk updated ${selectedEmployeeIds.length} employee(s) on ${formatDateDisplay(targetDate)} to ${bulkStatus}.`,
        });
        setSelectedEmployeeIds([]);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  function toggleSelectAllFiltered() {
    const allIds = filteredEmployees.map((e) => e.id);
    const allSelected =
      allIds.length > 0 &&
      allIds.every((id) => selectedEmployeeIds.includes(id));
    setSelectedEmployeeIds(allSelected ? [] : allIds);
  }

  async function handleToggleMonthLock(lock: boolean) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await toggleAttendanceMonthLockAction(year, month, lock);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "Failed to update month lock.",
        });
      } else {
        setFeedback({
          type: "success",
          text: lock
            ? `${MONTH_NAMES[month - 1]} ${year} locked.`
            : `${MONTH_NAMES[month - 1]} ${year} unlocked for editing.`,
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const yearOptions = [year - 1, year, year + 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            Attendance Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {MONTH_NAMES[month - 1]} {year} — Monthly spreadsheet view
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Month"
            value={month}
            onChange={(e) => navigateMonth(year, Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Year"
            value={year}
            onChange={(e) => navigateMonth(Number(e.target.value), month)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLocked && (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
          <span>
            {lockReason === "auto_locked"
              ? "This month was automatically locked (1 day after month end). Attendance is read-only until an Admin or Super Admin unlocks it."
              : "This month is locked. Attendance records are read-only until an Admin or Super Admin unlocks it."}
          </span>
          {canManageLock && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleToggleMonthLock(false)}
              className="shrink-0 rounded-lg bg-[#0f2942] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1a3b5c] disabled:opacity-60"
            >
              Unlock Month
            </button>
          )}
        </div>
      )}

      {!isLocked && canManageLock && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleToggleMonthLock(true)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Lock {MONTH_NAMES[month - 1]} {year}
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === "success"
              ? "border-teal-200 bg-teal-50 text-teal-900"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Search, Filter & Legend */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search employee by name or control no..."
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
          />

          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {ATTENDANCE_STATUSES.map((code) => {
            const meta = ATTENDANCE_STATUS_META[code];
            return (
              <span
                key={code}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}
              >
                <span className="font-bold">{meta.code}</span>
                <span>{meta.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Bulk Update Bar */}
      {editable && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Bulk Update ({selectedEmployeeIds.length} selected)
          </span>
          <select
            value={bulkDate || days[0]?.dateStr || ""}
            onChange={(e) => setBulkDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            {days.map((d) => (
              <option key={d.dateStr} value={d.dateStr}>
                {d.dayLabel} ({d.weekdayShort})
              </option>
            ))}
          </select>
          <select
            value={bulkStatus}
            onChange={(e) =>
              setBulkStatus(e.target.value as AttendanceStatus)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            {ATTENDANCE_STATUSES.filter((code) => code !== "SH").map((code) => (
              <option key={code} value={code}>
                {code} – {ATTENDANCE_STATUS_META[code].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={saving || selectedEmployeeIds.length === 0}
            onClick={handleBulkUpdate}
            className="rounded-lg bg-[#0d9488] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0f766e] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Apply Bulk Update"}
          </button>
        </div>
      )}

      {/* Spreadsheet Grid */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {filteredEmployees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No active employees found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="sticky left-0 z-20 min-w-[230px] border-r border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-700">
                    <div className="flex items-center gap-2">
                      {editable && (
                        <input
                          type="checkbox"
                          aria-label="Select all employees"
                          checked={
                            filteredEmployees.length > 0 &&
                            filteredEmployees.every((e) =>
                              selectedEmployeeIds.includes(e.id)
                            )
                          }
                          onChange={toggleSelectAllFiltered}
                          className="h-3.5 w-3.5 rounded border-slate-300"
                        />
                      )}
                      <span>Employee</span>
                    </div>
                  </th>
                  {days.map((d) => {
                    const holiday = holidayMap.get(d.dateStr);
                    const isWo = weeklyOffSet.has(d.dayOfWeek);
                    return (
                      <th
                        key={d.dateStr}
                        title={
                          holiday
                            ? `Holiday: ${holiday.name}`
                            : isWo
                              ? "Weekly Off"
                              : d.dateStr
                        }
                        className={`min-w-[44px] border-r border-slate-200 px-1 py-1.5 text-center font-semibold ${
                          holiday
                            ? "bg-teal-50 text-teal-900"
                            : isWo
                              ? "bg-slate-200/70 text-slate-700"
                              : "text-slate-700"
                        }`}
                      >
                        <div>{d.dayLabel}</div>
                        <div className="text-[10px] font-normal text-slate-500">
                          {d.weekdayShort}
                        </div>
                        {holiday && (
                          <div className="mt-0.5 truncate text-[9px] font-medium text-teal-700">
                            H
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((emp) => {
                  const isChecked = selectedEmployeeIds.includes(emp.id);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/50">
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2">
                        <div className="flex items-center gap-2.5">
                          {editable && (
                            <input
                              type="checkbox"
                              aria-label={`Select ${emp.full_name}`}
                              checked={isChecked}
                              onChange={() =>
                                setSelectedEmployeeIds((prev) =>
                                  prev.includes(emp.id)
                                    ? prev.filter((id) => id !== emp.id)
                                    : [...prev, emp.id]
                                )
                              }
                              className="h-3.5 w-3.5 rounded border-slate-300"
                            />
                          )}
                          <EmployeeAvatar
                            name={emp.full_name}
                            avatarUrl={emp.avatar_url}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {emp.full_name}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {emp.control_number}
                            </p>
                          </div>
                        </div>
                      </td>

                      {days.map((d) => {
                        const holiday = holidayMap.get(d.dateStr);
                        const isWo = weeklyOffSet.has(d.dayOfWeek);
                        const recStatus = recordMap.get(
                          `${emp.id}:${d.dateStr}`
                        );
                        const cell = resolveCellDisplay({
                          recordStatus: recStatus,
                          holidayName: holiday?.name,
                          isWeeklyOff: isWo,
                        });
                        const isOpen =
                          activeCell?.employeeId === emp.id &&
                          activeCell?.dateStr === d.dateStr;

                        const meta = cell.displayStatus
                          ? ATTENDANCE_STATUS_META[cell.displayStatus]
                          : null;
                        const shHours = shortLeaveHoursMap.get(
                          `${emp.id}:${d.dateStr}`
                        );

                        return (
                          <td
                            key={d.dateStr}
                            className={`relative border-r border-slate-100 p-1 text-center ${
                              holiday
                                ? "bg-teal-50/30"
                                : isWo
                                  ? "bg-slate-100/60"
                                  : ""
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!editable || saving}
                              title={
                                cell.displayStatus === "SH"
                                  ? `Present + Short Leave (${shHours ?? "?"}h)`
                                  : cell.holidayName
                                    ? `Holiday: ${cell.holidayName}`
                                    : cell.isWeeklyOff
                                      ? "Weekly Off"
                                      : d.dateStr
                              }
                              onClick={() =>
                                setActiveCell(
                                  isOpen
                                    ? null
                                    : {
                                        employeeId: emp.id,
                                        dateStr: d.dateStr,
                                      }
                                )
                              }
                              className={`relative inline-flex h-7 min-w-[40px] items-center justify-center gap-0.5 rounded border px-1 text-[11px] font-semibold transition-colors ${
                                cell.displayStatus === "SH"
                                  ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                                  : meta
                                    ? meta.badgeClass
                                    : "border-dashed border-slate-200 text-slate-400 hover:border-slate-300"
                              } ${
                                editable
                                  ? "cursor-pointer hover:ring-2 hover:ring-[#0d9488]/30"
                                  : "cursor-default"
                              }`}
                            >
                              {cell.displayStatus === "SH" ? (
                                <>
                                  <span>P</span>
                                  {shHours !== undefined && (
                                    <span className="rounded bg-indigo-100 px-1 text-[9px] font-bold text-indigo-800">
                                      {shHours}h
                                    </span>
                                  )}
                                </>
                              ) : (
                                cell.displayStatus ?? "—"
                              )}
                              {cell.isExplicitRecord &&
                                (cell.isHoliday || cell.isWeeklyOff) && (
                                  <span
                                    className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#0f2942]"
                                    aria-hidden="true"
                                  />
                                )}
                            </button>

                            {isOpen && editable && (
                              <div className="absolute left-0 top-9 z-30 grid w-36 grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
                                {ATTENDANCE_STATUSES.map((code) => (
                                  <button
                                    key={code}
                                    type="button"
                                    onClick={() =>
                                      handleCellSelect(
                                        emp.id,
                                        emp.full_name,
                                        d.dateStr,
                                        code
                                      )
                                    }
                                    className={`rounded border px-1 py-1 text-[10px] font-bold ${ATTENDANCE_STATUS_META[code].badgeClass}`}
                                  >
                                    {code}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Short Leave Hours Popup */}
      {shortLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              Short Leave Hours
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {shortLeaveModal.employeeName} ·{" "}
              {formatDateDisplay(shortLeaveModal.dateStr)}
            </p>
            <p className="mt-1 text-[11px] text-emerald-700">
              This day will be counted as Present with Short Leave hours shown
              beside P.
            </p>

            <form onSubmit={handleShortLeaveSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Hours Taken (0.5 – 8)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="8"
                  required
                  value={shortLeaveHours}
                  onChange={(e) => setShortLeaveHours(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  value={shortLeaveNote}
                  onChange={(e) => setShortLeaveNote(e.target.value)}
                  placeholder="Optional note"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShortLeaveModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f766e] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Short Leave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
