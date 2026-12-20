"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth";
import type { UserRole } from "@/types";

export interface UserActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export async function inviteUserAction(
  formData: FormData
): Promise<UserActionResult> {
  try {
    const session = await requirePermission("manage_users");
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const fullName = String(formData.get("full_name") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const role = String(formData.get("role") ?? "viewer") as UserRole;

    if (!email || !email.includes("@")) {
      return { ok: false, error: "Valid email is required." };
    }
    if (password.length < 6) {
      return {
        ok: false,
        error: "Password must be at least 6 characters long.",
      };
    }
    if (role !== "admin" && role !== "viewer") {
      return {
        ok: false,
        error: "New users can only be assigned Admin or Viewer role.",
      };
    }

    const adminClient = createAdminClient();
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { role },
    });

    if (error || !data.user) {
      return { ok: false, error: error?.message ?? "Failed to create user." };
    }

    await adminClient.from("profiles").upsert({
      id: data.user.id,
      email,
      full_name: fullName,
      role,
      is_active: true,
    });

    const supabase = await createClient();
    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "user_created",
      entity_type: "profile",
      entity_id: data.user.id,
      metadata: { email, role },
    });

    revalidatePath("/users");
    return { ok: true, message: `User ${email} created as ${role}.` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateUserRoleAction(
  targetUserId: string,
  nextRole: UserRole
): Promise<UserActionResult> {
  try {
    const session = await requirePermission("manage_users");
    if (targetUserId === session.userId) {
      return { ok: false, error: "You cannot change your own role." };
    }
    if (nextRole !== "admin" && nextRole !== "viewer") {
      return {
        ok: false,
        error: "Role can only be changed between Admin and Viewer.",
      };
    }

    const supabase = await createClient();
    const { data: target } = await supabase
      .from("profiles")
      .select("role, email")
      .eq("id", targetUserId)
      .single();

    if (!target || target.role === "super_admin") {
      return {
        ok: false,
        error: "Super Admin accounts cannot be modified here.",
      };
    }

    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", targetUserId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "user_role_updated",
      entity_type: "profile",
      entity_id: targetUserId,
      metadata: { email: target.email, role: nextRole },
    });

    revalidatePath("/users");
    return { ok: true, message: `Updated role for ${target.email} to ${nextRole}.` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function toggleUserActiveAction(
  targetUserId: string,
  nextActive: boolean
): Promise<UserActionResult> {
  try {
    const session = await requirePermission("manage_users");
    if (targetUserId === session.userId) {
      return { ok: false, error: "You cannot deactivate your own account." };
    }

    const supabase = await createClient();
    const { data: target } = await supabase
      .from("profiles")
      .select("role, email")
      .eq("id", targetUserId)
      .single();

    if (!target || target.role === "super_admin") {
      return {
        ok: false,
        error: "Super Admin accounts cannot be deactivated.",
      };
    }

    const { error } = await supabase
      .from("profiles")
      .update({ is_active: nextActive })
      .eq("id", targetUserId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: nextActive ? "user_activated" : "user_deactivated",
      entity_type: "profile",
      entity_id: targetUserId,
      metadata: { email: target.email, is_active: nextActive },
    });

    revalidatePath("/users");
    return {
      ok: true,
      message: `${target.email} ${nextActive ? "activated" : "deactivated"}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function deleteUserAction(
  targetUserId: string
): Promise<UserActionResult> {
  try {
    const session = await requirePermission("manage_users");
    if (targetUserId === session.userId) {
      return { ok: false, error: "You cannot delete your own account." };
    }

    const supabase = await createClient();
    const { data: target } = await supabase
      .from("profiles")
      .select("role, email")
      .eq("id", targetUserId)
      .single();

    if (!target || target.role === "super_admin") {
      return {
        ok: false,
        error: "Super Admin accounts cannot be deleted.",
      };
    }

    const adminClient = createAdminClient();
    const { error } = await adminClient.auth.admin.deleteUser(targetUserId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "user_deleted",
      entity_type: "profile",
      entity_id: targetUserId,
      metadata: { email: target.email, role: target.role },
    });

    revalidatePath("/users");
    return { ok: true, message: `Deleted user ${target.email}.` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
