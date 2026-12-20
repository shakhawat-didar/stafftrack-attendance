import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { formatRoleLabel } from "@/lib/permissions";
import { getDashboardBundle } from "@/lib/dashboard/queries";
import { extractDepartments } from "@/lib/employees/queries";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

async function DashboardLoader() {
  const session = await requireAuth();
  const bundle = await getDashboardBundle();
  const departments = extractDepartments(bundle.employees);

  return (
    <DashboardClient
      todayStr={bundle.todayStr}
      year={bundle.year}
      month={bundle.month}
      employees={bundle.employees}
      departments={departments}
      todayRecords={bundle.todayRecords}
      monthRecords={bundle.monthRecords}
      leaveYears={bundle.leaveYears}
      upcomingHolidays={bundle.upcomingHolidays}
      recentUpdates={bundle.recentUpdates}
      userName={session.profile.full_name || session.email}
      roleLabel={formatRoleLabel(session.profile.role)}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading dashboard...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
