"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth";
import {
  ADMIN_CONTROLLABLE_PERMISSIONS,
  type AdminPermissionOverrides,
} from "@/lib/permissions";
import { validateAvatarFile } from "@/lib/employees/validation";

export interface SettingsActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export async function toggleAttendanceLockAction(
  year: number,
  month: number,
  lock: boolean
): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("lock_attendance");
    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    ) {
      return { ok: false, error: "Invalid year or month." };
    }

    const supabase = await createClient();
    const payload: Record<string, unknown> = lock
      ? {
          year,
          month,
          is_locked: true,
          locked_by: session.userId,
          locked_at: new Date().toISOString(),
        }
      : {
          year,
          month,
          is_locked: false,
          unlocked_by: session.userId,
          unlocked_at: new Date().toISOString(),
        };

    const { error } = await supabase
      .from("attendance_locks")
      .upsert(payload, { onConflict: "year,month" });

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: lock ? "attendance_month_locked" : "attendance_month_unlocked",
      entity_type: "attendance_locks",
      entity_id: `${year}-${String(month).padStart(2, "0")}`,
      metadata: { year, month, is_locked: lock },
    });

    revalidatePath("/settings");
    revalidatePath("/attendance");
    return {
      ok: true,
      message: `${year}-${String(month).padStart(2, "0")} ${lock ? "locked" : "unlocked"}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateSystemSettingsAction(
  formData: FormData
): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("manage_settings");
    const orgName = String(formData.get("organization_name") ?? "").trim();
    const clAlloc = Number(formData.get("annual_cl_allocation") ?? 10);
    const slAlloc = Number(formData.get("annual_sl_allocation") ?? 14);
    const shHours = Number(formData.get("short_leave_hours_per_cl") ?? 8);
    const adminHolidays = formData.get("admin_can_manage_holidays") === "true";

    if (!orgName) {
      return { ok: false, error: "Organization name is required." };
    }

    const supabase = await createClient();
    const updates = [
      { key: "organization_name", value: orgName, updated_by: session.userId },
      { key: "annual_cl_allocation", value: clAlloc, updated_by: session.userId },
      { key: "annual_sl_allocation", value: slAlloc, updated_by: session.userId },
      { key: "short_leave_hours_per_cl", value: shHours, updated_by: session.userId },
      {
        key: "admin_can_manage_holidays",
        value: adminHolidays,
        updated_by: session.userId,
      },
    ];

    const { error } = await supabase
      .from("app_settings")
      .upsert(updates, { onConflict: "key" });

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "system_settings_updated",
      entity_type: "app_settings",
      entity_id: "global",
      metadata: { orgName, clAlloc, slAlloc, shHours, adminHolidays },
    });

    revalidatePath("/settings");
    return { ok: true, message: "System settings saved." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateAdminUserPermissionsAction(
  targetUserId: string,
  permissions: AdminPermissionOverrides
): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("manage_settings");
    if (!targetUserId) {
      return { ok: false, error: "Select an Admin user." };
    }

    const sanitized: AdminPermissionOverrides = {};
    for (const item of ADMIN_CONTROLLABLE_PERMISSIONS) {
      sanitized[item.action] = permissions[item.action] !== false;
    }

    const supabase = await createClient();
    const { data: existing } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "admin_user_permissions")
      .maybeSingle();

    const currentMap =
      existing?.value && typeof existing.value === "object"
        ? { ...(existing.value as Record<string, AdminPermissionOverrides>) }
        : {};

    currentMap[targetUserId] = sanitized;

    const { error } = await supabase.from("app_settings").upsert(
      {
        key: "admin_user_permissions",
        value: currentMap,
        updated_by: session.userId,
      },
      { onConflict: "key" }
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "admin_user_permissions_updated",
      entity_type: "app_settings",
      entity_id: targetUserId,
      metadata: { target_user_id: targetUserId, permissions: sanitized },
    });

    revalidatePath("/settings");
    revalidatePath("/staff");
    revalidatePath("/attendance");
    revalidatePath("/leave");
    revalidatePath("/holidays");
    revalidatePath("/reports");
    return { ok: true, message: "Permissions updated for selected Admin." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function uploadDeveloperPhotoAction(
  formData: FormData
): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("manage_settings");
    const file = formData.get("photo");
    if (!(file instanceof File)) {
      return { ok: false, error: "Please select an image file." };
    }

    const validation = validateAvatarFile({
      type: file.type,
      size: file.size,
    });
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    const ext =
      file.type === "image/webp"
        ? "webp"
        : file.type === "image/png"
          ? "png"
          : "jpg";
    const filePath = `system/developer-${Date.now()}.${ext}`;

    const supabase = await createClient();
    const { error: uploadError } = await supabase.storage
      .from("employee-avatars")
      .upload(filePath, await file.arrayBuffer(), {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("employee-avatars").getPublicUrl(filePath);

    const { error: saveErr } = await supabase.from("app_settings").upsert(
      {
        key: "developer_avatar_url",
        value: publicUrl,
        updated_by: session.userId,
      },
      { onConflict: "key" }
    );

    if (saveErr) {
      return { ok: false, error: saveErr.message };
    }

    revalidatePath("/settings");
    revalidatePath("/about");
    return { ok: true, message: "Developer profile photo updated." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function cleanupAuditLogsAction(
  retentionDays: number
): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("manage_settings");
    if (
      !Number.isInteger(retentionDays) ||
      retentionDays < 30 ||
      retentionDays > 3650
    ) {
      return {
        ok: false,
        error: "Retention period must be between 30 and 3650 days.",
      };
    }

    const adminClient = createAdminClient();
    const { data, error } = await adminClient.rpc("cleanup_old_audit_logs", {
      p_retention_days: retentionDays,
      p_actor_id: session.userId,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const deletedCount = Number(data ?? 0);
    revalidatePath("/audit-logs");
    revalidatePath("/settings");
    return {
      ok: true,
      message: `Audit log cleanup complete: removed ${deletedCount} log(s) older than ${retentionDays} days.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
