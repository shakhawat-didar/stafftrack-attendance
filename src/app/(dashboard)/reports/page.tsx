import Link from "next/link";
import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { extractDepartments } from "@/lib/employees/queries";
import { getDaysInMonth } from "@/lib/attendance/calendar";
import {
  buildMonthlyReportRows,
  buildYearlyReportRows,
} from "@/lib/reports/calculations";
import {
  getMonthlyReportData,
  getYearlyReportData,
} from "@/lib/reports/queries";
import { MonthlyReportClient } from "@/components/reports/MonthlyReportClient";
import { YearlyReportClient } from "@/components/reports/YearlyReportClient";

interface ReportsSearchParams {
  type?: string;
  year?: string;
  month?: string;
}

async function AttendanceReportLoader({
  searchParams,
}: {
  searchParams: Promise<ReportsSearchParams>;
}) {
  const session = await requireAuth();
  const params = await searchParams;
  const now = new Date();

  const reportType = params.type === "yearly" ? "yearly" : "monthly";
  const year = Number(params.year) || now.getUTCFullYear();
  const month = Math.min(
    12,
    Math.max(1, Number(params.month) || now.getUTCMonth() + 1)
  );
  const canExport = hasPermission(
    session.profile.role,
    "export_reports",
    session.adminPermissions
  );

  let reportView: React.ReactNode;
  if (reportType === "yearly") {
    const data = await getYearlyReportData(year);
    const rows = buildYearlyReportRows(data);
    const departments = extractDepartments(data.employees);
    reportView = (
      <YearlyReportClient
        year={year}
        rows={rows}
        departments={departments}
        canExport={canExport}
      />
    );
  } else {
    const data = await getMonthlyReportData(year, month);
    const rows = buildMonthlyReportRows({
      ...data,
      year,
      month,
    });
    const days = getDaysInMonth(year, month);
    const departments = extractDepartments(data.employees);
    reportView = (
      <MonthlyReportClient
        year={year}
        month={month}
        days={days}
        rows={rows}
        departments={departments}
        canExport={canExport}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0d9488]">
            Attendance Report
          </p>
          <p className="mt-0.5 text-sm text-slate-500">
            Select Monthly or Yearly to generate and export attendance reports.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Report type"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm"
        >
          <Link
            href={`/reports?type=monthly&year=${year}&month=${month}`}
            role="tab"
            aria-selected={reportType === "monthly"}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              reportType === "monthly"
                ? "bg-[#0d9488] text-white"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            Monthly Report
          </Link>
          <Link
            href={`/reports?type=yearly&year=${year}`}
            role="tab"
            aria-selected={reportType === "yearly"}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              reportType === "yearly"
                ? "bg-[#0d9488] text-white"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            Yearly Report
          </Link>
        </div>
      </div>

      {reportView}
    </div>
  );
}

export default function AttendanceReportPage({
  searchParams,
}: {
  searchParams: Promise<ReportsSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading attendance report...
        </div>
      }
    >
      <AttendanceReportLoader searchParams={searchParams} />
    </Suspense>
  );
}
