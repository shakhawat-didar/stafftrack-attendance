import { createClient } from "@/lib/supabase/server";

export interface HolidayRecord {
  id: string;
  holiday_date: string;
  year: number;
  name: string;
  holiday_type: string;
  description: string | null;
}

export interface WeeklyOffRecord {
  day_of_week: number;
  is_weekly_off: boolean;
}

export async function getAdminCanManageHolidays(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "admin_can_manage_holidays")
    .maybeSingle();

  if (!data) return true;
  return data.value === true || data.value === "true";
}

export async function getHolidaysAndWeeklyOff(year: number): Promise<{
  holidays: HolidayRecord[];
  weeklyOffs: WeeklyOffRecord[];
}> {
  const supabase = await createClient();

  const [holRes, woRes] = await Promise.all([
    supabase
      .from("holidays")
      .select("id, holiday_date, year, name, holiday_type, description")
      .eq("year", year)
      .order("holiday_date", { ascending: true }),
    supabase
      .from("weekly_off_settings")
      .select("day_of_week, is_weekly_off")
      .order("day_of_week", { ascending: true }),
  ]);

  if (holRes.error) {
    throw new Error(`Failed to load holidays: ${holRes.error.message}`);
  }

  return {
    holidays: (holRes.data ?? []) as HolidayRecord[],
    weeklyOffs: (woRes.data ?? []) as WeeklyOffRecord[],
  };
}
