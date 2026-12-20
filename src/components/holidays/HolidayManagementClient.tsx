"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { HolidayRecord, WeeklyOffRecord } from "@/lib/holidays/queries";
import { formatDateDisplay } from "@/lib/date";
import {
  deleteHolidayAction,
  importHolidaysAction,
  updateWeeklyOffAction,
  upsertHolidayAction,
} from "@/app/(dashboard)/holidays/actions";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface HolidayManagementClientProps {
  year: number;
  holidays: HolidayRecord[];
  weeklyOffs: WeeklyOffRecord[];
  canManageHolidays: boolean;
  canManageWeeklyOff: boolean;
}

export function HolidayManagementClient({
  year,
  holidays,
  weeklyOffs,
  canManageHolidays,
  canManageWeeklyOff,
}: HolidayManagementClientProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [editing, setEditing] = useState<HolidayRecord | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const weeklyOffMap = new Map<number, boolean>(
    weeklyOffs.map((w) => [w.day_of_week, w.is_weekly_off])
  );

  const yearOptions = [year - 1, year, year + 1];

  async function handleToggleWeeklyOff(dayOfWeek: number, current: boolean) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateWeeklyOffAction(dayOfWeek, !current);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Update failed." });
      } else {
        setFeedback({
          type: "success",
          text: `${DAY_NAMES[dayOfWeek]} updated.`,
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveHoliday(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await upsertHolidayAction(new FormData(e.currentTarget));
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Save failed." });
      } else {
        setModalOpen(false);
        setEditing(null);
        setFeedback({
          type: "success",
          text: res.message ?? "Holiday saved.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deleteHolidayAction(id);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Delete failed." });
      } else {
        setFeedback({ type: "success", text: "Holiday removed." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleImport() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await importHolidaysAction(importText);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Import failed." });
      } else {
        setImportOpen(false);
        setImportText("");
        setFeedback({
          type: "success",
          text: res.message ?? "Holidays imported.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            Holiday &amp; Weekly Off Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure government holidays and weekly off days. Staff working
            on holidays can still be marked Present.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Holiday Year"
            value={year}
            onChange={(e) => router.push(`/holidays?year=${e.target.value}`)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {canManageHolidays && (
            <>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Import List
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="rounded-lg bg-[#0d9488] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0f766e]"
              >
                + Add Holiday
              </button>
            </>
          )}
        </div>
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

      {/* Weekly Off Settings */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0f2942]">
              Weekly Off Configuration
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {canManageWeeklyOff
                ? "Click any day to toggle Weekly Off status."
                : "Only Super Admins can modify weekly off days."}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {DAY_NAMES.map((dayName, idx) => {
            const isOff = weeklyOffMap.get(idx) ?? false;
            return (
              <button
                key={dayName}
                type="button"
                disabled={!canManageWeeklyOff || busy}
                onClick={() => handleToggleWeeklyOff(idx, isOff)}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  isOff
                    ? "border-teal-300 bg-teal-50 text-teal-900"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                } ${canManageWeeklyOff ? "hover:opacity-90" : "cursor-default"}`}
              >
                <p className="text-xs font-semibold">{dayName}</p>
                <p className="mt-0.5 text-[11px]">
                  {isOff ? "Weekly Off" : "Working Day"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Holidays List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Holidays ({year})
          </h2>
        </div>

        {holidays.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No holidays configured for {year} yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Holiday Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Description</th>
                  {canManageHolidays && (
                    <th className="px-4 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {holidays.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {formatDateDisplay(h.holiday_date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {h.name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium capitalize text-teal-800">
                        {h.holiday_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {h.description || "—"}
                    </td>
                    {canManageHolidays && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(h);
                              setModalOpen(true);
                            }}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(h.id)}
                            className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Holiday Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              {editing ? "Edit Holiday" : "Add Holiday"}
            </h2>
            <form onSubmit={handleSaveHoliday} className="mt-4 space-y-4">
              {editing && (
                <input type="hidden" name="id" value={editing.id} />
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Date
                </label>
                <input
                  name="holiday_date"
                  type="date"
                  required
                  defaultValue={editing?.holiday_date ?? `${year}-01-01`}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Holiday Name
                </label>
                <input
                  name="name"
                  required
                  defaultValue={editing?.name ?? ""}
                  placeholder="Victory Day"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Type
                </label>
                <select
                  name="holiday_type"
                  defaultValue={editing?.holiday_type ?? "government"}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="government">Government Holiday</option>
                  <option value="optional">Optional / Religious</option>
                  <option value="organizational">Organizational</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description (optional)
                </label>
                <input
                  name="description"
                  defaultValue={editing?.description ?? ""}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {busy ? "Saving..." : "Save Holiday"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              Import Official Holiday List
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Paste CSV lines (<code className="font-mono">YYYY-MM-DD, Holiday Name, government</code>) or a JSON array.
            </p>
            <textarea
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={"2026-02-21, Language Martyrs Day, government\n2026-03-26, Independence Day, government"}
              className="mt-3 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !importText.trim()}
                onClick={handleImport}
                className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {busy ? "Importing..." : "Import Holidays"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
