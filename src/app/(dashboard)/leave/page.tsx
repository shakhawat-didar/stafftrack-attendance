import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getLeaveBundle } from "@/lib/leave/queries";
import { LeaveManagementClient } from "@/components/leave/LeaveManagementClient";

async function LeaveLoader({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const session = await requireAuth();
  const params = await searchParams;
  const year = Number(params.year) || new Date().getUTCFullYear();
  const bundle = await getLeaveBundle(year);

  return (
    <LeaveManagementClient
      year={year}
      employees={bundle.employees}
      leaveYears={bundle.leaveYears}
      transactions={bundle.transactions}
      shortLeaves={bundle.shortLeaves}
      canManageLeaves={hasPermission(
        session.profile.role,
        "manage_leaves",
        session.adminPermissions
      )}
    />
  );
}

export default function LeavePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading leave balances...
        </div>
      }
    >
      <LeaveLoader searchParams={searchParams} />
    </Suspense>
  );
}
