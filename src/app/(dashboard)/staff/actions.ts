"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth";
import {
  validateAvatarFile,
  validateEmployeeInput,
} from "@/lib/employees/validation";
import type { EmploymentStatus } from "@/types";

export interface ActionResult<T = null> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function recordAuditLog(
  actorId: string,
  actorEmail: string,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>
) {
  const supabase = await createClient();
  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    actor_email: actorEmail,
    action,
    entity_type: "employee",
    entity_id: entityId,
    metadata,
  });
}

export async function createEmployeeAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requirePermission("manage_employees");

    const parsed = validateEmployeeInput({
      control_number: String(formData.get("control_number") ?? ""),
      full_name: String(formData.get("full_name") ?? ""),
      department: String(formData.get("department") ?? ""),
      designation: String(formData.get("designation") ?? ""),
      joining_date: String(formData.get("joining_date") ?? ""),
      status: "active",
    });

    if (!parsed.ok || !parsed.data) {
      return { ok: false, error: parsed.error ?? "Invalid employee data." };
    }

    const supabase = await createClient();
    const { data: maxOrderRow } = await supabase
      .from("employees")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextSortOrder = (maxOrderRow?.sort_order ?? 0) + 1;

    const { data, error } = await supabase
      .from("employees")
      .insert({
        ...parsed.data,
        sort_order: nextSortOrder,
        created_by: session.userId,
      })
      .select("id")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        return {
          ok: false,
          error: "An employee with this Control Number already exists.",
        };
      }
      return {
        ok: false,
        error: error?.message ?? "Failed to create employee.",
      };
    }

    await recordAuditLog(
      session.userId,
      session.email,
      "employee_created",
      data.id,
      parsed.data
    );

    revalidatePath("/staff");
    return { ok: true, data: { id: data.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateEmployeeAction(
  employeeId: string,
  formData: FormData
): Promise<ActionResult> {
  try {
    const session = await requirePermission("manage_employees");

    const parsed = validateEmployeeInput({
      control_number: String(formData.get("control_number") ?? ""),
      full_name: String(formData.get("full_name") ?? ""),
      department: String(formData.get("department") ?? ""),
      designation: String(formData.get("designation") ?? ""),
      joining_date: String(formData.get("joining_date") ?? ""),
      status:
        formData.get("status") === "inactive" ? "inactive" : "active",
    });

    if (!parsed.ok || !parsed.data) {
      return { ok: false, error: parsed.error ?? "Invalid employee data." };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("employees")
      .update(parsed.data)
      .eq("id", employeeId);

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          error: "Another employee already uses this Control Number.",
        };
      }
      return { ok: false, error: error.message };
    }

    await recordAuditLog(
      session.userId,
      session.email,
      "employee_updated",
      employeeId,
      parsed.data
    );

    revalidatePath("/staff");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function toggleEmployeeStatusAction(
  employeeId: string,
  nextStatus: EmploymentStatus
): Promise<ActionResult> {
  try {
    const session = await requirePermission("manage_employees");
    const status: EmploymentStatus =
      nextStatus === "inactive" ? "inactive" : "active";

    const supabase = await createClient();
    const { error } = await supabase
      .from("employees")
      .update({ status })
      .eq("id", employeeId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await recordAuditLog(
      session.userId,
      session.email,
      status === "inactive" ? "employee_deactivated" : "employee_reactivated",
      employeeId,
      { status }
    );

    revalidatePath("/staff");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function uploadEmployeeAvatarAction(
  employeeId: string,
  formData: FormData
): Promise<ActionResult<{ avatarUrl: string }>> {
  try {
    const session = await requirePermission("upload_avatars");

    const file = formData.get("avatar");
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
    const filePath = `${employeeId}/avatar-${Date.now()}.${ext}`;

    const supabase = await createClient();
    const arrayBuffer = await file.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from("employee-avatars")
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("employee-avatars").getPublicUrl(filePath);

    const { error: updateError } = await supabase
      .from("employees")
      .update({ avatar_url: publicUrl })
      .eq("id", employeeId);

    if (updateError) {
      return { ok: false, error: updateError.message };
    }

    await recordAuditLog(
      session.userId,
      session.email,
      "employee_avatar_updated",
      employeeId,
      { avatar_url: publicUrl }
    );

    revalidatePath("/staff");
    return { ok: true, data: { avatarUrl: publicUrl } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function removeEmployeeAvatarAction(
  employeeId: string
): Promise<ActionResult> {
  try {
    const session = await requirePermission("upload_avatars");

    const supabase = await createClient();
    const { error } = await supabase
      .from("employees")
      .update({ avatar_url: null })
      .eq("id", employeeId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await recordAuditLog(
      session.userId,
      session.email,
      "employee_avatar_removed",
      employeeId,
      {}
    );

    revalidatePath("/staff");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function reorderEmployeesAction(
  orderedIds: string[]
): Promise<ActionResult> {
  try {
    const session = await requirePermission("manage_employees");

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return { ok: false, error: "No employee order provided." };
    }

    const supabase = await createClient();
    const updates = orderedIds.map((id, index) =>
      supabase
        .from("employees")
        .update({ sort_order: index + 1 })
        .eq("id", id)
    );

    const results = await Promise.all(updates);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      return { ok: false, error: failed.error.message };
    }

    await recordAuditLog(
      session.userId,
      session.email,
      "employees_reordered",
      "bulk",
      { count: orderedIds.length }
    );

    revalidatePath("/staff");
    revalidatePath("/attendance");
    revalidatePath("/leave");
    revalidatePath("/reports");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
