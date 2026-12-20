"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth";
import { isValidAttendanceStatus } from "@/lib/attendance/calendar";
import { resolveMonthLockState } from "@/lib/attendance/lock";
import type { AttendanceStatus } from "@/types";

export interface AttendanceActionResult {
  ok: boolean;
  error?: string;
  warning?: string;
}

function parseYearMonth(dateStr: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

async function isMonthLocked(year: number, month: number): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_locks")
    .select("is_locked")
    .eq("year", year)
    .eq("month", month)
    .maybeSingle();

  return resolveMonthLockState({
    year,
    month,
    lockRecord: data as { is_locked: boolean } | null,
  }).isLocked;
}

export async function toggleAttendanceMonthLockAction(
  year: number,
  month: number,
  lock: boolean
): Promise<AttendanceActionResult> {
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

    revalidatePath("/attendance");
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

async function syncLeaveForAttendanceChange(params: {
  employeeId: string;
  attendanceDate: string;
  year: number;
  prevStatus: AttendanceStatus | null;
  nextStatus: AttendanceStatus;
  actorId: string;
}) {
  if (params.prevStatus === params.nextStatus) return;

  const supabase = await createClient();

  const adjustLeave = async (leaveType: "CL" | "SL", deltaDays: number) => {
    await supabase.rpc("ensure_leave_year", {
      p_employee_id: params.employeeId,
      p_year: params.year,
    });

    const { data: ly } = await supabase
      .from("leave_years")
      .select("id, cl_used, sl_used")
      .eq("employee_id", params.employeeId)
      .eq("year", params.year)
      .single();

    if (!ly) return;

    const field = leaveType === "CL" ? "cl_used" : "sl_used";
    const currentUsed = Number(ly[field] ?? 0);
    const nextUsed = Math.max(0, Number((currentUsed + deltaDays).toFixed(2)));

    await supabase
      .from("leave_years")
      .update({ [field]: nextUsed })
      .eq("id", ly.id);

    await supabase.from("leave_transactions").insert({
      employee_id: params.employeeId,
      year: params.year,
      leave_type: leaveType,
      delta: -deltaDays,
      reason:
        deltaDays > 0
          ? `Attendance marked as ${leaveType} on ${params.attendanceDate}`
          : `Attendance changed from ${leaveType} to ${params.nextStatus} on ${params.attendanceDate}`,
      reference_date: params.attendanceDate,
      source_type: "attendance_calendar",
      created_by: params.actorId,
    });
  };

  if (params.prevStatus === "CL") await adjustLeave("CL", -1);
  if (params.prevStatus === "SL") await adjustLeave("SL", -1);
  if (params.nextStatus === "CL") await adjustLeave("CL", 1);
  if (params.nextStatus === "SL") await adjustLeave("SL", 1);
}

export async function upsertAttendanceAction(params: {
  employeeId: string;
  attendanceDate: string;
  status: AttendanceStatus;
  notes?: string;
  shortLeaveHours?: number;
}): Promise<AttendanceActionResult> {
  try {
    const session = await requirePermission("update_attendance");

    if (!isValidAttendanceStatus(params.status)) {
      return { ok: false, error: "Invalid attendance status." };
    }

    if (params.status === "SH") {
      const hrs = params.shortLeaveHours ?? 0;
      if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 8) {
        return {
          ok: false,
          error: "Short leave hours must be between 0.5 and 8.",
        };
      }
    }

    const ym = parseYearMonth(params.attendanceDate);
    if (!ym) {
      return { ok: false, error: "Invalid attendance date." };
    }

    if (await isMonthLocked(ym.year, ym.month)) {
      return {
        ok: false,
        error: "This month is locked. Only an Admin or Super Admin can unlock it.",
      };
    }

    const supabase = await createClient();
    const { data: existing } = await supabase
      .from("attendance_records")
      .select("status")
      .eq("employee_id", params.employeeId)
      .eq("attendance_date", params.attendanceDate)
      .maybeSingle();

    const prevStatus = (existing?.status as AttendanceStatus | undefined) ?? null;

    const noteValue =
      params.status === "SH" && params.shortLeaveHours
        ? `${params.shortLeaveHours}h${params.notes?.trim() ? ` - ${params.notes.trim()}` : ""}`
        : params.notes?.trim() || null;

    const { error } = await supabase.from("attendance_records").upsert(
      {
        employee_id: params.employeeId,
        attendance_date: params.attendanceDate,
        status: params.status,
        notes: noteValue,
        marked_by: session.userId,
      },
      { onConflict: "employee_id,attendance_date" }
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    await syncLeaveForAttendanceChange({
      employeeId: params.employeeId,
      attendanceDate: params.attendanceDate,
      year: ym.year,
      prevStatus,
      nextStatus: params.status,
      actorId: session.userId,
    });

    let warning: string | undefined;
    if (params.status === "SH" && params.shortLeaveHours) {
      const { data: slRes, error: slErr } = await supabase.rpc(
        "record_short_leave_tx",
        {
          p_employee_id: params.employeeId,
          p_leave_date: params.attendanceDate,
          p_hours: params.shortLeaveHours,
          p_reason: params.notes?.trim() || "Short leave from attendance calendar",
          p_idempotency_key: `att:${params.employeeId}:${params.attendanceDate}`,
          p_actor_id: session.userId,
        }
      );
      if (slErr) {
        return { ok: false, error: slErr.message };
      }
      const slData = (slRes ?? {}) as {
        insufficient_cl_warning?: boolean;
        cl_balance?: number;
      };
      if (slData.insufficient_cl_warning) {
        warning = `Warning: Insufficient CL balance (current CL balance: ${slData.cl_balance ?? 0}). Pending CL deduction recorded.`;
      }
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "attendance_updated",
      entity_type: "attendance_record",
      entity_id: `${params.employeeId}:${params.attendanceDate}`,
      metadata: {
        employee_id: params.employeeId,
        attendance_date: params.attendanceDate,
        status: params.status,
        short_leave_hours:
          params.status === "SH" ? params.shortLeaveHours : undefined,
      },
    });

    revalidatePath("/attendance");
    revalidatePath("/leave");
    return { ok: true, warning };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function bulkUpsertAttendanceAction(params: {
  employeeIds: string[];
  attendanceDates: string[];
  status: AttendanceStatus;
}): Promise<AttendanceActionResult> {
  try {
    const session = await requirePermission("update_attendance");

    if (!isValidAttendanceStatus(params.status)) {
      return { ok: false, error: "Invalid attendance status." };
    }

    if (params.employeeIds.length === 0 || params.attendanceDates.length === 0) {
      return {
        ok: false,
        error: "Select at least one employee and one date.",
      };
    }

    // Verify none of the target months are locked
    const checkedMonths = new Set<string>();
    for (const dateStr of params.attendanceDates) {
      const ym = parseYearMonth(dateStr);
      if (!ym) {
        return { ok: false, error: `Invalid date: ${dateStr}` };
      }
      const key = `${ym.year}-${ym.month}`;
      if (!checkedMonths.has(key)) {
        checkedMonths.add(key);
        if (await isMonthLocked(ym.year, ym.month)) {
          return {
            ok: false,
            error: `Month ${key} is locked and cannot be edited.`,
          };
        }
      }
    }

    const rows = params.employeeIds.flatMap((employeeId) =>
      params.attendanceDates.map((attendanceDate) => ({
        employee_id: employeeId,
        attendance_date: attendanceDate,
        status: params.status,
        marked_by: session.userId,
      }))
    );

    const supabase = await createClient();
    const { error } = await supabase
      .from("attendance_records")
      .upsert(rows, { onConflict: "employee_id,attendance_date" });

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "attendance_bulk_updated",
      entity_type: "attendance_record",
      entity_id: `${params.employeeIds.length}x${params.attendanceDates.length}`,
      metadata: {
        employee_count: params.employeeIds.length,
        dates: params.attendanceDates,
        status: params.status,
      },
    });

    revalidatePath("/attendance");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
