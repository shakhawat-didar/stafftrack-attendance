"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth";

export interface LeaveActionResult {
  ok: boolean;
  error?: string;
  warning?: string;
  message?: string;
}

export async function recordLeaveUsageAction(formData: FormData): Promise<LeaveActionResult> {
  try {
    const session = await requirePermission("manage_leaves");
    const employeeId = String(formData.get("employee_id") ?? "").trim();
    const leaveType = String(formData.get("leave_type") ?? "");
    const referenceDate = String(formData.get("reference_date") ?? "").trim();
    const days = Number(formData.get("days") ?? 0);
    const reason = String(formData.get("reason") ?? "").trim();

    if (!employeeId) return { ok: false, error: "Select an employee." };
    if (leaveType !== "CL" && leaveType !== "SL") {
      return { ok: false, error: "Leave type must be CL or SL." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
      return { ok: false, error: "Valid leave date is required." };
    }
    if (!Number.isFinite(days) || days <= 0 || days > 30) {
      return { ok: false, error: "Leave days must be between 0.5 and 30." };
    }

    const year = Number(referenceDate.slice(0, 4));
    const supabase = await createClient();

    const { error } = await supabase.rpc("record_leave_usage_tx", {
      p_employee_id: employeeId,
      p_year: year,
      p_leave_type: leaveType,
      p_days: days,
      p_reason: reason || `${leaveType} leave`,
      p_reference_date: referenceDate,
      p_actor_id: session.userId,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/leave");
    return {
      ok: true,
      message: `Recorded ${days} day(s) of ${leaveType}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function recordShortLeaveAction(
  formData: FormData
): Promise<LeaveActionResult> {
  try {
    const session = await requirePermission("manage_leaves");
    const employeeId = String(formData.get("employee_id") ?? "").trim();
    const leaveDate = String(formData.get("leave_date") ?? "").trim();
    const hours = Number(formData.get("hours") ?? 0);
    const reason = String(formData.get("reason") ?? "").trim();
    const idempotencyKey = String(
      formData.get("idempotency_key") ?? ""
    ).trim();

    if (!employeeId) return { ok: false, error: "Select an employee." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(leaveDate)) {
      return { ok: false, error: "Valid short leave date is required." };
    }
    if (!Number.isFinite(hours) || hours <= 0 || hours > 8) {
      return {
        ok: false,
        error: "Short leave hours must be between 0.5 and 8.",
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("record_short_leave_tx", {
      p_employee_id: employeeId,
      p_leave_date: leaveDate,
      p_hours: hours,
      p_reason: reason || "Short leave",
      p_idempotency_key: idempotencyKey || `${employeeId}:${leaveDate}:${hours}`,
      p_actor_id: session.userId,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const res = (data ?? {}) as {
      duplicate?: boolean;
      cl_deducted_now?: number;
      remaining_hours?: number;
      cl_balance?: number;
      insufficient_cl_warning?: boolean;
    };

    revalidatePath("/leave");

    if (res.duplicate) {
      return {
        ok: true,
        message: "Duplicate request detected; no duplicate deduction applied.",
      };
    }

    const warning = res.insufficient_cl_warning
      ? `Warning: Employee has insufficient CL balance (current CL balance: ${res.cl_balance ?? 0}). Pending CL deduction obligation recorded.`
      : undefined;

    return {
      ok: true,
      warning,
      message: `Recorded ${hours}h Short Leave (${res.cl_deducted_now ?? 0} CL deducted, ${res.remaining_hours ?? 0}h remaining).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function runAnnualLeaveResetAction(
  targetYear: number
): Promise<LeaveActionResult> {
  try {
    const session = await requirePermission("manage_leaves");
    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      return { ok: false, error: "Invalid target year." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("run_annual_leave_reset_tx", {
      p_target_year: targetYear,
      p_actor_id: session.userId,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/leave");
    return {
      ok: true,
      message: `Annual reset verified for ${targetYear}: ${Number(data ?? 0)} employee record(s) initialized (idempotent).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
