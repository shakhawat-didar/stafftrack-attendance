import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SystemSettingsClient } from "@/components/settings/SystemSettingsClient";

async function SettingsLoader() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();

  const [settingsRes, locksRes, adminsRes] = await Promise.all([
    supabase.from("app_settings").select("key, value"),
    supabase
      .from("attendance_locks")
      .select("year, month, is_locked")
      .order("year", { ascending: false })
      .order("month", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, full_name, email, is_active")
      .eq("role", "admin")
      .order("full_name", { ascending: true }),
  ]);

  const settingsMap: Record<string, unknown> = {};
  for (const row of settingsRes.data ?? []) {
    settingsMap[row.key as string] = row.value;
  }

  const now = new Date();
  return (
    <SystemSettingsClient
      settings={settingsMap}
      locks={
        (locksRes.data ?? []) as {
          year: number;
          month: number;
          is_locked: boolean;
        }[]
      }
      adminUsers={
        (adminsRes.data ?? []) as {
          id: string;
          full_name: string;
          email: string;
          is_active: boolean;
        }[]
      }
      currentYear={now.getUTCFullYear()}
      currentMonth={now.getUTCMonth() + 1}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading system settings...
        </div>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}
