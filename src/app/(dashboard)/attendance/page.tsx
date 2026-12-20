import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getMonthlyAttendanceBundle } from "@/lib/attendance/queries";
import { extractDepartments } from "@/lib/employees/queries";
import { AttendanceCalendarClient } from "@/components/attendance/AttendanceCalendarClient";

async function AttendanceLoader({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const session = await requireAuth();
  const params = await searchParams;
  const now = new Date();
  const year = Number(params.year) || now.getUTCFullYear();
  const month = Number(params.month) || now.getUTCMonth() + 1;
  const safeMonth = Math.min(12, Math.max(1, month));

  const bundle = await getMonthlyAttendanceBundle(year, safeMonth);
  const departments = extractDepartments(bundle.employees);

  return (
    <AttendanceCalendarClient
      year={year}
      month={safeMonth}
      employees={bundle.employees}
      departments={departments}
      records={bundle.records}
      holidays={bundle.holidays}
      weeklyOffDays={bundle.weeklyOffDays}
      shortLeaves={bundle.shortLeaves}
      isLocked={bundle.isLocked}
      lockReason={bundle.lockReason}
      canEdit={hasPermission(
        session.profile.role,
        "update_attendance",
        session.adminPermissions
      )}
      canManageLock={hasPermission(
        session.profile.role,
        "lock_attendance",
        session.adminPermissions
      )}
    />
  );
}

export default function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading attendance calendar...
        </div>
      }
    >
      <AttendanceLoader searchParams={searchParams} />
    </Suspense>
  );
}
