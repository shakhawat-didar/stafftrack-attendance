"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { YearlyReportRow } from "@/lib/reports/calculations";
import { exportTableToExcel, exportTableToPdf } from "@/lib/reports/export";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

interface YearlyReportClientProps {
  year: number;
  rows: YearlyReportRow[];
  departments: string[];
  canExport: boolean;
}

export function YearlyReportClient({
  year,
  rows,
  departments,
  canExport,
}: YearlyReportClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");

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

  const headers = [
    "Employee Name",
    "Control No.",
    "Department",
    ...SHORT_MONTHS.map((m) => `${m} (P)`),
    "Total Present",
    "Total Absent",
    "CL Used",
    "SL Used",
    "Short Leave (h)",
    "SL→CL Deducted",
    "Rem. CL",
    "Rem. SL",
    "Attendance %",
  ];

  const exportRows = filtered.map((r) => [
    r.employeeName,
    r.controlNumber,
    r.department,
    ...r.monthlyBreakdown.map((m) => m.present),
    r.totalPresentDays,
    r.totalAbsentDays,
    r.totalClUsed,
    r.totalSlUsed,
    r.totalShortLeaveHours,
    r.shortLeaveClDeductions,
    r.remainingCl,
    r.remainingSl,
    `${r.attendancePercentage}%`,
  ]);

  const yearOptions = [year - 2, year - 1, year, year + 1];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            Yearly Attendance Report ({year})
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Month-by-month comparison and annual leave reconciliation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Yearly Report Year"
            value={year}
            onChange={(e) =>
              router.push(`/reports?type=yearly&year=${e.target.value}`)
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
            <>
              <button
                type="button"
                onClick={() =>
                  exportTableToPdf({
                    title: "StaffTrack Yearly Attendance Report",
                    subtitle: `Year ${year}`,
                    headers,
                    rows: exportRows,
                    filename: `stafftrack-yearly-${year}.pdf`,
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
                    sheetName: `Yearly ${year}`,
                    headers,
                    rows: exportRows,
                    filename: `stafftrack-yearly-${year}.xlsx`,
                  })
                }
                className="rounded-lg bg-[#0d9488] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0f766e]"
              >
                Export Excel
              </button>
            </>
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

      {/* Yearly Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3">
                  Employee
                </th>
                {SHORT_MONTHS.map((m) => (
                  <th key={m} className="px-2 py-3 text-center">
                    {m}
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Pres.</th>
                <th className="px-3 py-3 text-right">Abs.</th>
                <th className="px-3 py-3 text-right">CL</th>
                <th className="px-3 py-3 text-right">SL</th>
                <th className="px-3 py-3 text-right">SH(h)</th>
                <th className="px-3 py-3 text-right">SL→CL</th>
                <th className="px-3 py-3 text-right">Rem.CL</th>
                <th className="px-3 py-3 text-right">Rem.SL</th>
                <th className="px-3 py-3 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={22}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No yearly records found for this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 bg-white px-3 py-2.5 font-medium text-slate-900">
                      <div>{r.employeeName}</div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {r.controlNumber}
                      </div>
                    </td>
                    {r.monthlyBreakdown.map((m) => (
                      <td
                        key={m.month}
                        className="px-2 py-2.5 text-center text-slate-700"
                        title={`Present: ${m.present}, Absent: ${m.absent}, Leave: ${m.leave}`}
                      >
                        {m.present}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                      {r.totalPresentDays}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-rose-700">
                      {r.totalAbsentDays}
                    </td>
                    <td className="px-3 py-2.5 text-right">{r.totalClUsed}</td>
                    <td className="px-3 py-2.5 text-right">{r.totalSlUsed}</td>
                    <td className="px-3 py-2.5 text-right text-indigo-700">
                      {r.totalShortLeaveHours}h
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {r.shortLeaveClDeductions}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-teal-700">
                      {r.remainingCl}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                      {r.remainingSl}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#0f2942]">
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
