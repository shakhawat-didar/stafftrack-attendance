"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ADMIN_CONTROLLABLE_PERMISSIONS,
  type AdminPermissionOverrides,
} from "@/lib/permissions";
import {
  cleanupAuditLogsAction,
  toggleAttendanceLockAction,
  updateAdminUserPermissionsAction,
  updateSystemSettingsAction,
  uploadDeveloperPhotoAction,
} from "@/app/(dashboard)/settings/actions";

interface AttendanceLockRow {
  year: number;
  month: number;
  is_locked: boolean;
}

interface AdminUserOption {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
}

interface SystemSettingsClientProps {
  settings: Record<string, unknown>;
  locks: AttendanceLockRow[];
  adminUsers: AdminUserOption[];
  currentYear: number;
  currentMonth: number;
}

export function SystemSettingsClient({
  settings,
  locks,
  adminUsers,
  currentYear,
  currentMonth,
}: SystemSettingsClientProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [lockYear, setLockYear] = useState(currentYear);
  const [lockMonth, setLockMonth] = useState(currentMonth);
  const [retentionDays, setRetentionDays] = useState(180);
  const devPhotoInputRef = useRef<HTMLInputElement>(null);

  const rawPerUserMap =
    settings.admin_user_permissions &&
    typeof settings.admin_user_permissions === "object"
      ? (settings.admin_user_permissions as Record<
          string,
          AdminPermissionOverrides
        >)
      : {};

  const getInitialPermsForUser = (userId: string): AdminPermissionOverrides => {
    const userRaw = rawPerUserMap[userId] ?? {};
    const out: AdminPermissionOverrides = {};
    for (const item of ADMIN_CONTROLLABLE_PERMISSIONS) {
      out[item.action] = userRaw[item.action] !== false;
    }
    return out;
  };

  const [selectedAdminId, setSelectedAdminId] = useState<string>(
    adminUsers[0]?.id ?? ""
  );
  const [adminPermsByUser, setAdminPermsByUser] = useState<
    Record<string, AdminPermissionOverrides>
  >(() => {
    const init: Record<string, AdminPermissionOverrides> = {};
    for (const u of adminUsers) {
      init[u.id] = getInitialPermsForUser(u.id);
    }
    return init;
  });

  const activeAdminPerms =
    adminPermsByUser[selectedAdminId] ?? getInitialPermsForUser(selectedAdminId);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleLockToggle(lock: boolean) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await toggleAttendanceLockAction(lockYear, lockMonth, lock);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Failed." });
      } else {
        setFeedback({ type: "success", text: res.message ?? "Updated." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateSystemSettingsAction(
        new FormData(e.currentTarget)
      );
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Save failed." });
      } else {
        setFeedback({ type: "success", text: res.message ?? "Saved." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAdminPerms() {
    if (!selectedAdminId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateAdminUserPermissionsAction(
        selectedAdminId,
        activeAdminPerms
      );
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Failed." });
      } else {
        setFeedback({
          type: "success",
          text: res.message ?? "Admin permissions updated.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDevPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.set("photo", file);
      const res = await uploadDeveloperPhotoAction(fd);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Upload failed." });
      } else {
        setFeedback({
          type: "success",
          text: res.message ?? "Developer photo updated.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
      if (devPhotoInputRef.current) devPhotoInputRef.current.value = "";
    }
  }

  const devAvatarUrl =
    typeof settings.developer_avatar_url === "string"
      ? settings.developer_avatar_url
      : null;

  async function handleCleanupLogs() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await cleanupAuditLogsAction(retentionDays);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Cleanup failed." });
      } else {
        setFeedback({
          type: "success",
          text: res.message ?? "Audit logs cleaned up.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
          System Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage attendance month locks, leave configuration, and backup
          policies (Super Admin only).
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-teal-200 bg-teal-50 text-teal-900"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Attendance Lock */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[#0f2942]">
          Attendance Month Lock
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Lock completed months to prevent further attendance edits. Only Super
          Admins can unlock.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            value={lockMonth}
            onChange={(e) => setLockMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                Month {String(m).padStart(2, "0")}
              </option>
            ))}
          </select>

          <select
            value={lockYear}
            onChange={(e) => setLockYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleLockToggle(true)}
            className="rounded-lg bg-[#0f2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#1a3b5c] disabled:opacity-60"
          >
            Lock Month
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleLockToggle(false)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Unlock Month
          </button>
        </div>

        {locks.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {locks.map((l) => (
              <span
                key={`${l.year}-${l.month}`}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  l.is_locked
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {l.year}-{String(l.month).padStart(2, "0")}:{" "}
                {l.is_locked ? "Locked" : "Unlocked"}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* General & Leave Configuration */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0f2942]">
          Organization &amp; Leave Rules
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Organization Name
            </label>
            <input
              name="organization_name"
              defaultValue={String(
                settings.organization_name ?? "StaffTrack Organization"
              )}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Admins Can Manage Holidays
            </label>
            <select
              name="admin_can_manage_holidays"
              defaultValue={String(settings.admin_can_manage_holidays ?? true)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="true">Yes</option>
              <option value="false">No (Super Admin Only)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Annual CL Allocation (Days)
            </label>
            <input
              name="annual_cl_allocation"
              type="number"
              defaultValue={Number(settings.annual_cl_allocation ?? 10)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Annual SL Allocation (Days)
            </label>
            <input
              name="annual_sl_allocation"
              type="number"
              defaultValue={Number(settings.annual_sl_allocation ?? 14)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Short Leave Hours per CL Deduction
            </label>
            <input
              name="short_leave_hours_per_cl"
              type="number"
              defaultValue={Number(settings.short_leave_hours_per_cl ?? 8)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f766e] disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save Configuration"}
          </button>
        </div>
      </form>

      {/* Admin Feature Permissions (Per-Person) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[#0f2942]">
          Admin Feature Permissions (Per Person)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Select an individual Admin user and check or uncheck the features they
          are allowed to use. Unchecked features are hidden and blocked on the
          server for that specific Admin.
        </p>

        {adminUsers.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            No Admin accounts found yet. Invite or promote an Admin user in{" "}
            <span className="font-semibold">User Management</span> to configure
            per-person permissions.
          </div>
        ) : (
          <>
            <div className="mt-4">
              <label
                htmlFor="admin-user-select"
                className="block text-xs font-medium text-slate-700"
              >
                Select Admin User
              </label>
              <select
                id="admin-user-select"
                value={selectedAdminId}
                onChange={(e) => setSelectedAdminId(e.target.value)}
                className="mt-1 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {adminUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name ? `${u.full_name} (${u.email})` : u.email}
                    {u.is_active ? "" : " [Inactive]"}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ADMIN_CONTROLLABLE_PERMISSIONS.map((item) => {
                const checked = activeAdminPerms[item.action] !== false;
                return (
                  <label
                    key={item.action}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setAdminPermsByUser((prev) => ({
                          ...prev,
                          [selectedAdminId]: {
                            ...activeAdminPerms,
                            [item.action]: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0d9488]"
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-4">
              <button
                type="button"
                disabled={busy || !selectedAdminId}
                onClick={handleSaveAdminPerms}
                className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f766e] disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save Permissions for Selected Admin"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Developer Profile Photo (shown in About & Guide) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[#0f2942]">
          Developer Profile Photo (About Page)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Upload or update the developer picture shown on the About &amp; Guide
          page (WebP, JPEG, or PNG, max 1 MB).
        </p>
        <div className="mt-4 flex items-center gap-4">
          {devAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={devAvatarUrl}
              alt="Shakhawat Hossain"
              className="h-14 w-14 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0f2942] text-base font-bold text-white">
              S
            </div>
          )}
          <div>
            <input
              ref={devPhotoInputRef}
              type="file"
              accept="image/webp,image/jpeg,image/png"
              onChange={handleDevPhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => devPhotoInputRef.current?.click()}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {busy ? "Uploading..." : "Upload Developer Photo"}
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log Retention & Cleanup */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[#0f2942]">
          Audit Log Retention &amp; Cleanup
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Remove old audit log entries to keep the database compact while
          preserving all employee, attendance, and leave records.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            aria-label="Audit log retention period"
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value={30}>Keep last 30 days</option>
            <option value={90}>Keep last 90 days</option>
            <option value={180}>Keep last 180 days (Recommended)</option>
            <option value={365}>Keep last 365 days</option>
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={handleCleanupLogs}
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-60"
          >
            {busy ? "Cleaning..." : "Clean Up Old Audit Logs"}
          </button>
        </div>
      </div>

      {/* Database Backup Strategy */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[#0f2942]">
          Database Backup Strategy
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          PostgreSQL data is protected by Supabase Point-in-Time Recovery /
          daily automated backups. For manual off-site backups, use{" "}
          <code className="font-mono">pg_dump</code> against your Supabase
          connection string or export Monthly/Yearly Excel &amp; PDF reports.
        </p>
      </div>
    </div>
  );
}
