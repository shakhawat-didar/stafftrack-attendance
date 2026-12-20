"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ATTENDANCE_STATUS_META,
  type CalendarDay,
} from "@/lib/attendance/calendar";
import type { MonthlyReportRow } from "@/lib/reports/calculations";
import { exportTableToExcel, exportTableToPdf } from "@/lib/reports/export";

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

interface MonthlyReportClientProps {
  year: number;
  month: number;
  days: CalendarDay[];
  rows: MonthlyReportRow[];
  departments: string[];
  canExport: boolean;
}

type ExportMode = "both" | "details" | "summary";

export function MonthlyReportClient({
  year,
  month,
  days,
  rows,
  departments,
  canExport,
}: MonthlyReportClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [exportMode, setExportMode] = useState<ExportMode>("both");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (department !== "all" && r.department !== department) return false;
      if (q) {
        return (
          r.employeeName.toLowerCase().includes(q) ||
          r.controlNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [rows, search, department]);

  const dateHeaders = days.map((d) => d.dayLabel);
  const summaryHeaders = [
    "Present",
    "Absent",
    "CL",
    "SL",
    "SH (h)",
    "Rem. CL",
    "Rem. SL",
    "Attendance %",
  ];

  const headers = [
    "Employee Name",
    "Control No.",
    ...(exportMode !== "summary" ? dateHeaders : []),
    ...(exportMode !== "details" ? summaryHeaders : []),
  ];

  const exportRows = filtered.map((r) => {
    const dateCells = r.dailyStatuses.map((cell) => {
      if (cell.status === "SH") {
        return cell.shortLeaveHours ? `P(${cell.shortLeaveHours}h)` : "P(SH)";
      }
      return cell.status ?? "-";
    });
    const summaryCells = [
      r.presentDays,
      r.absentDays,
      r.clUsedInMonth,
      r.slUsedInMonth,
      r.shortLeaveHoursInMonth,
      r.remainingCl,
      r.remainingSl,
      `${r.attendancePercentage}%`,
    ];

    return [
      r.employeeName,
      r.controlNumber,
      ...(exportMode !== "summary" ? dateCells : []),
      ...(exportMode !== "details" ? summaryCells : []),
    ];
  });

  const exportSuffix =
    exportMode === "details"
      ? "-details"
      : exportMode === "summary"
        ? "-summary"
        : "";

  const yearOptions = [year - 1, year, year + 1];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            Monthly Attendance Report
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {MONTH_NAMES[month - 1]} {year} — Day-by-day attendance details and
            monthly totals
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Report Month"
              value={month}
              onChange={(e) =>
                router.push(`/reports?type=monthly&year=${year}&month=${e.target.value}`)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Report Year"
              value={year}
              onChange={(e) =>
                router.push(`/reports?type=monthly&year=${e.target.value}&month=${month}`)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {canExport && (
              <select
                aria-label="Export Content"
                value={exportMode}
                onChange={(e) => setExportMode(e.target.value as ExportMode)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
              >
                <option value="both">Export: Date-Wise + Summary</option>
                <option value="details">Export: Date-Wise Only</option>
                <option value="summary">Export: Summary Only</option>
              </select>
            )}
          </div>

          {canExport && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportTableToPdf({
                    title: "StaffTrack Monthly Attendance Report",
                    subtitle: `${MONTH_NAMES[month - 1]} ${year} (${
                      exportMode === "details"
                        ? "Date-Wise Details"
                        : exportMode === "summary"
                          ? "Summary"
                          : "Date-Wise + Summary"
                    })`,
                    headers,
                    rows: exportRows,
                    filename: `stafftrack-monthly-${year}-${String(month).padStart(2, "0")}${exportSuffix}.pdf`,
                  })
                }
                className="rounded-lg bg-[#0f2942] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1a3b5c]"
              >
                Export PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  exportTableToExcel({
                    sheetName: `${MONTH_NAMES[month - 1]} ${year}`,
                    headers,
                    rows: exportRows,
                    filename: `stafftrack-monthly-${year}-${String(month).padStart(2, "0")}${exportSuffix}.xlsx`,
                  })
                }
                className="rounded-lg bg-[#0d9488] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0f766e]"
              >
                Export Excel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by employee name or control no..."
          className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none"
        />
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Date-Wise Detailed Report Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="sticky left-0 z-20 min-w-[180px] border-r border-slate-200 bg-slate-50 px-3 py-2.5">
                  Employee
                </th>
                {days.map((d) => (
                  <th
                    key={d.dateStr}
                    className="min-w-[38px] border-r border-slate-200 px-1 py-2 text-center"
                  >
                    <div>{d.dayLabel}</div>
                    <div className="text-[9px] font-normal text-slate-500">
                      {d.weekdayShort}
                    </div>
                  </th>
                ))}
                <th className="px-2.5 py-2 text-right text-emerald-800">Pres.</th>
                <th className="px-2.5 py-2 text-right text-rose-800">Abs.</th>
                <th className="px-2.5 py-2 text-right">CL</th>
                <th className="px-2.5 py-2 text-right">SL</th>
                <th className="px-2.5 py-2 text-right">SH</th>
                <th className="px-2.5 py-2 text-right">Rem.CL</th>
                <th className="px-2.5 py-2 text-right">Rem.SL</th>
                <th className="px-2.5 py-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={days.length + 9}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No records found for this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2">
                      <div className="font-medium text-slate-900">
                        {r.employeeName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {r.controlNumber}
                      </div>
                    </td>

                    {r.dailyStatuses.map((cell) => {
                      const meta = cell.status
                        ? ATTENDANCE_STATUS_META[cell.status]
                        : null;
                      return (
                        <td
                          key={cell.dateStr}
                          title={
                            cell.status === "SH"
                              ? `${cell.dateStr}: Present + Short Leave (${cell.shortLeaveHours ?? "?"}h)`
                              : cell.holidayName
                                ? `${cell.dateStr}: Holiday (${cell.holidayName})`
                                : `${cell.dateStr}: ${cell.status ?? "Unmarked"}`
                          }
                          className="border-r border-slate-100 px-1 py-1.5 text-center"
                        >
                          {cell.status === "SH" ? (
                            <span className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-100 px-1 py-0.5 text-[10px] font-bold text-emerald-800">
                              <span>P</span>
                              {cell.shortLeaveHours !== undefined && (
                                <span className="text-[9px] text-indigo-800">
                                  {cell.shortLeaveHours}h
                                </span>
                              )}
                            </span>
                          ) : meta ? (
                            <span
                              className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                            >
                              {cell.status}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="px-2.5 py-2 text-right font-semibold text-emerald-700">
                      {r.presentDays}
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-rose-700">
                      {r.absentDays}
                    </td>
                    <td className="px-2.5 py-2 text-right">{r.clUsedInMonth}</td>
                    <td className="px-2.5 py-2 text-right">{r.slUsedInMonth}</td>
                    <td className="px-2.5 py-2 text-right text-indigo-700">
                      {r.shortLeaveHoursInMonth}h
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-teal-700">
                      {r.remainingCl}
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-slate-800">
                      {r.remainingSl}
                    </td>
                    <td className="px-2.5 py-2 text-right font-bold text-[#0f2942]">
                      {r.attendancePercentage}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
