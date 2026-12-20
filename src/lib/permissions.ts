import type { PermissionAction, UserRole } from "@/types";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<PermissionAction>> = {
  super_admin: new Set<PermissionAction>([
    "view_dashboard",
    "view_employees",
    "manage_employees",
    "upload_avatars",
    "view_attendance",
    "update_attendance",
    "view_leaves",
    "manage_leaves",
    "view_holidays",
    "manage_holidays",
    "manage_weekly_off",
    "view_reports",
    "export_reports",
    "view_audit_logs",
    "manage_users",
    "manage_settings",
    "lock_attendance",
  ]),
  admin: new Set<PermissionAction>([
    "view_dashboard",
    "view_employees",
    "manage_employees",
    "upload_avatars",
    "view_attendance",
    "update_attendance",
    "view_leaves",
    "manage_leaves",
    "view_holidays",
    "manage_holidays",
    "view_reports",
    "export_reports",
    "lock_attendance",
  ]),
  viewer: new Set<PermissionAction>([
    "view_dashboard",
    "view_employees",
    "view_attendance",
    "view_leaves",
    "view_holidays",
    "view_reports",
  ]),
};

export const ADMIN_CONTROLLABLE_PERMISSIONS: {
  action: PermissionAction;
  label: string;
  description: string;
}[] = [
  {
    action: "manage_employees",
    label: "Manage Employees",
    description: "Add, edit, and deactivate staff records",
  },
  {
    action: "upload_avatars",
    label: "Upload Profile Pictures",
    description: "Upload, replace, or remove employee photos",
  },
  {
    action: "update_attendance",
    label: "Update Attendance",
    description: "Mark and bulk-update daily attendance",
  },
  {
    action: "lock_attendance",
    label: "Lock / Unlock Months",
    description: "Lock or unlock monthly attendance sheets",
  },
  {
    action: "manage_leaves",
    label: "Manage Leaves & Short Leave",
    description: "Record CL, SL, and Short Leave entries",
  },
  {
    action: "manage_holidays",
    label: "Manage Holidays",
    description: "Add, edit, remove, and import holidays",
  },
  {
    action: "export_reports",
    label: "Export Reports",
    description: "Download Monthly & Yearly PDF and Excel reports",
  },
];

export type AdminPermissionOverrides = Partial<Record<PermissionAction, boolean>>;

export function hasPermission(
  role: UserRole | null | undefined,
  action: PermissionAction,
  adminOverrides?: AdminPermissionOverrides
): boolean {
  if (!role) return false;
  const baseAllowed = ROLE_PERMISSIONS[role]?.has(action) ?? false;
  if (!baseAllowed) return false;

  if (role === "admin" && adminOverrides && action in adminOverrides) {
    return adminOverrides[action] !== false;
  }

  return true;
}

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "admin":
      return "Admin";
    case "viewer":
      return "Viewer";
  }
}
