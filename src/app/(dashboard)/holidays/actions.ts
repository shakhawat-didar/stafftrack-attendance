"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth";
import { getAdminCanManageHolidays } from "@/lib/holidays/queries";
import {
  parseHolidayImportText,
  validateHolidayInput,
} from "@/lib/holidays/validation";

async function assertCanManageHolidays() {
  const session = await requirePermission("manage_holidays");
  if (session.profile.role === "admin") {
    const allowed = await getAdminCanManageHolidays();
    if (!allowed) {
      throw new Error(
        "Holiday management is currently restricted to Super Admins in System Settings."
      );
    }
  }
  return session;
}

export interface HolidayActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export async function upsertHolidayAction(
  formData: FormData
): Promise<HolidayActionResult> {
  try {
    const session = await assertCanManageHolidays();
    const id = String(formData.get("id") ?? "").trim();

    const parsed = validateHolidayInput({
      holiday_date: String(formData.get("holiday_date") ?? ""),
      name: String(formData.get("name") ?? ""),
      holiday_type: String(formData.get("holiday_type") ?? "government"),
      description: String(formData.get("description") ?? ""),
    });

    if (!parsed.ok || !parsed.data) {
      return { ok: false, error: parsed.error ?? "Invalid holiday data." };
    }

    const supabase = await createClient();
    const { error } = id
      ? await supabase.from("holidays").update(parsed.data).eq("id", id)
      : await supabase
          .from("holidays")
          .upsert(
            { ...parsed.data, created_by: session.userId },
            { onConflict: "holiday_date" }
          );

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: id ? "holiday_updated" : "holiday_created",
      entity_type: "holiday",
      entity_id: parsed.data.holiday_date,
      metadata: parsed.data,
    });

    revalidatePath("/holidays");
    revalidatePath("/attendance");
    return {
      ok: true,
      message: `Saved holiday "${parsed.data.name}" (${parsed.data.holiday_date}).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function deleteHolidayAction(
  holidayId: string
): Promise<HolidayActionResult> {
  try {
    const session = await assertCanManageHolidays();
    const supabase = await createClient();

    const { error } = await supabase
      .from("holidays")
      .delete()
      .eq("id", holidayId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "holiday_deleted",
      entity_type: "holiday",
      entity_id: holidayId,
      metadata: {},
    });

    revalidatePath("/holidays");
    revalidatePath("/attendance");
    return { ok: true, message: "Holiday removed." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function importHolidaysAction(
  rawText: string
): Promise<HolidayActionResult> {
  try {
    const session = await assertCanManageHolidays();
    const parsed = parseHolidayImportText(rawText);

    if (!parsed.ok) {
      return { ok: false, error: parsed.error ?? "Invalid import data." };
    }

    const supabase = await createClient();
    const rows = parsed.items.map((item) => ({
      ...item,
      created_by: session.userId,
    }));

    const { error } = await supabase
      .from("holidays")
      .upsert(rows, { onConflict: "holiday_date" });

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "holidays_imported",
      entity_type: "holiday",
      entity_id: String(rows.length),
      metadata: { count: rows.length },
    });

    revalidatePath("/holidays");
    revalidatePath("/attendance");
    return {
      ok: true,
      message: `Imported ${rows.length} holiday(s).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateWeeklyOffAction(
  dayOfWeek: number,
  isWeeklyOff: boolean
): Promise<HolidayActionResult> {
  try {
    const session = await requirePermission("manage_weekly_off");
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return { ok: false, error: "Invalid day of week." };
    }

    const supabase = await createClient();
    const { error } = await supabase.from("weekly_off_settings").upsert(
      {
        day_of_week: dayOfWeek,
        is_weekly_off: isWeeklyOff,
        updated_by: session.userId,
      },
      { onConflict: "day_of_week" }
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: session.userId,
      actor_email: session.email,
      action: "weekly_off_updated",
      entity_type: "weekly_off_settings",
      entity_id: String(dayOfWeek),
      metadata: { day_of_week: dayOfWeek, is_weekly_off: isWeeklyOff },
    });

    revalidatePath("/holidays");
    revalidatePath("/attendance");
    return { ok: true, message: "Weekly off setting updated." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
