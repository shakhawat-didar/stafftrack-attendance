import test from "node:test";
import assert from "node:assert/strict";
import { hasPermission, isAdminRole, formatRoleLabel } from "../src/lib/permissions.ts";

test("viewer has read-only permissions and cannot mutate", () => {
  assert.equal(hasPermission("viewer", "view_dashboard"), true);
  assert.equal(hasPermission("viewer", "view_employees"), true);
  assert.equal(hasPermission("viewer", "view_attendance"), true);
  assert.equal(hasPermission("viewer", "view_leaves"), true);
  assert.equal(hasPermission("viewer", "view_reports"), true);

  assert.equal(hasPermission("viewer", "manage_employees"), false);
  assert.equal(hasPermission("viewer", "upload_avatars"), false);
  assert.equal(hasPermission("viewer", "update_attendance"), false);
  assert.equal(hasPermission("viewer", "manage_leaves"), false);
  assert.equal(hasPermission("viewer", "manage_users"), false);
  assert.equal(hasPermission("viewer", "manage_settings"), false);
  assert.equal(hasPermission("viewer", "view_audit_logs"), false);
  assert.equal(isAdminRole("viewer"), false);
});

test("admin can manage employees, attendance, leaves, and export reports, but not super_admin controls", () => {
  assert.equal(hasPermission("admin", "manage_employees"), true);
  assert.equal(hasPermission("admin", "upload_avatars"), true);
  assert.equal(hasPermission("admin", "update_attendance"), true);
  assert.equal(hasPermission("admin", "manage_leaves"), true);
  assert.equal(hasPermission("admin", "manage_holidays"), true);
  assert.equal(hasPermission("admin", "export_reports"), true);

  assert.equal(hasPermission("admin", "manage_users"), false);
  assert.equal(hasPermission("admin", "manage_settings"), false);
  assert.equal(hasPermission("admin", "manage_weekly_off"), false);
  assert.equal(hasPermission("admin", "lock_attendance"), true);
  assert.equal(hasPermission("admin", "view_audit_logs"), false);
  assert.equal(isAdminRole("admin"), true);
});

test("super_admin has full permissions", () => {
  assert.equal(hasPermission("super_admin", "manage_users"), true);
  assert.equal(hasPermission("super_admin", "manage_settings"), true);
  assert.equal(hasPermission("super_admin", "manage_weekly_off"), true);
  assert.equal(hasPermission("super_admin", "lock_attendance"), true);
  assert.equal(hasPermission("super_admin", "view_audit_logs"), true);
  assert.equal(isAdminRole("super_admin"), true);
});

test("null/undefined role has no permissions", () => {
  assert.equal(hasPermission(null, "view_dashboard"), false);
  assert.equal(hasPermission(undefined, "view_dashboard"), false);
  assert.equal(formatRoleLabel("super_admin"), "Super Admin");
});

test("adminOverrides dynamically restrict admin permissions without affecting super_admin", () => {
  const overrides = {
    export_reports: false,
    manage_holidays: false,
  };
  assert.equal(hasPermission("admin", "export_reports", overrides), false);
  assert.equal(hasPermission("admin", "manage_holidays", overrides), false);
  assert.equal(hasPermission("admin", "manage_employees", overrides), true);
  assert.equal(
    hasPermission("super_admin", "export_reports", overrides),
    true
  );
});
