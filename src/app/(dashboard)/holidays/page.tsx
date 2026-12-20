import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  getAdminCanManageHolidays,
  getHolidaysAndWeeklyOff,
} from "@/lib/holidays/queries";
import { HolidayManagementClient } from "@/components/holidays/HolidayManagementClient";

async function HolidaysLoader({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const session = await requireAuth();
  const params = await searchParams;
  const year = Number(params.year) || new Date().getUTCFullYear();
  const [{ holidays, weeklyOffs }, adminCanManage] = await Promise.all([
    getHolidaysAndWeeklyOff(year),
    getAdminCanManageHolidays(),
  ]);

  const canManageHolidays =
    session.profile.role === "super_admin" ||
    (hasPermission(
      session.profile.role,
      "manage_holidays",
      session.adminPermissions
    ) &&
      adminCanManage);

  return (
    <HolidayManagementClient
      year={year}
      holidays={holidays}
      weeklyOffs={weeklyOffs}
      canManageHolidays={canManageHolidays}
      canManageWeeklyOff={hasPermission(
        session.profile.role,
        "manage_weekly_off",
        session.adminPermissions
      )}
    />
  );
}

export default function HolidaysPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading holidays and weekly off settings...
        </div>
      }
    >
      <HolidaysLoader searchParams={searchParams} />
    </Suspense>
  );
}
