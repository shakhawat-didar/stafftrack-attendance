import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { extractDepartments, listEmployees } from "@/lib/employees/queries";
import { StaffDirectoryClient } from "@/components/staff/StaffDirectoryClient";

async function StaffDirectoryLoader() {
  const session = await requireAuth();
  const employees = await listEmployees();
  const departments = extractDepartments(employees);

  return (
    <StaffDirectoryClient
      initialEmployees={employees}
      departments={departments}
      canManageEmployees={hasPermission(
        session.profile.role,
        "manage_employees",
        session.adminPermissions
      )}
      canUploadAvatars={hasPermission(
        session.profile.role,
        "upload_avatars",
        session.adminPermissions
      )}
    />
  );
}

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading staff directory...
        </div>
      }
    >
      <StaffDirectoryLoader />
    </Suspense>
  );
}
