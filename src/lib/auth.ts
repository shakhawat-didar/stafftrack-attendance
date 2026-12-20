import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { hasPermission, type AdminPermissionOverrides } from "@/lib/permissions";
import type { PermissionAction, UserProfile, UserRole } from "@/types";

export interface AuthSession {
  userId: string;
  email: string;
  profile: UserProfile;
  adminPermissions?: AdminPermissionOverrides;
}

export async function getCurrentSession(): Promise<AuthSession | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<UserProfile>();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  let adminPermissions: AdminPermissionOverrides | undefined;
  if (profile.role === "admin") {
    const { data: permRows } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", [
        "admin_permissions",
        "admin_user_permissions",
        "admin_can_manage_holidays",
      ]);

    const overrides: AdminPermissionOverrides = {};
    for (const row of permRows ?? []) {
      if (
        row.key === "admin_permissions" &&
        row.value &&
        typeof row.value === "object"
      ) {
        Object.assign(overrides, row.value as AdminPermissionOverrides);
      }
      if (
        row.key === "admin_can_manage_holidays" &&
        (row.value === false || row.value === "false")
      ) {
        overrides.manage_holidays = false;
      }
    }
    // Per-person overrides take precedence over global defaults
    const userMapRow = (permRows ?? []).find(
      (r) => r.key === "admin_user_permissions"
    );
    if (userMapRow?.value && typeof userMapRow.value === "object") {
      const perUser = (
        userMapRow.value as Record<string, AdminPermissionOverrides>
      )[user.id];
      if (perUser && typeof perUser === "object") {
        Object.assign(overrides, perUser);
      }
    }
    adminPermissions = overrides;
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
    adminPermissions,
  };
}

export async function requireAuth(): Promise<AuthSession> {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<AuthSession> {
  const session = await requireAuth();
  if (!allowedRoles.includes(session.profile.role)) {
    redirect("/dashboard?error=unauthorized");
  }
  return session;
}

export async function requirePermission(
  action: PermissionAction
): Promise<AuthSession> {
  const session = await requireAuth();
  if (!hasPermission(session.profile.role, action, session.adminPermissions)) {
    throw new Error("Forbidden: insufficient permissions.");
  }
  return session;
}
