"use client";

import { useState } from "react";
import {
  createEmployeeAction,
  updateEmployeeAction,
} from "@/app/(dashboard)/staff/actions";
import type { Employee } from "@/types";
import { AvatarUploader } from "./AvatarUploader";

interface EmployeeFormModalProps {
  employee: Employee | null;
  canUploadAvatar: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function EmployeeFormModal({
  employee,
  canUploadAvatar,
  onClose,
  onSaved,
}: EmployeeFormModalProps) {
  const isEdit = Boolean(employee);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    employee?.avatar_url ?? null
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const formData = new FormData(e.currentTarget);
      const res = employee
        ? await updateEmployeeAction(employee.id, formData)
        : await createEmployeeAction(formData);

      if (!res.ok) {
        setError(res.error ?? "Failed to save employee.");
        return;
      }

      onSaved(
        isEdit
          ? "Employee details updated."
          : "New employee added to StaffTrack."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-lg font-semibold text-[#0f2942]">
            {isEdit ? "Edit Employee" : "Add New Employee"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {isEdit && employee && canUploadAvatar && (
            <AvatarUploader
              employeeId={employee.id}
              employeeName={employee.full_name}
              currentAvatarUrl={avatarUrl}
              onSuccess={(newUrl) => {
                setAvatarUrl(newUrl);
              }}
            />
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Control Number
                </label>
                <input
                  name="control_number"
                  required
                  defaultValue={employee?.control_number ?? ""}
                  placeholder="ST-001"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Joining Date
                </label>
                <input
                  name="joining_date"
                  type="date"
                  required
                  defaultValue={employee?.joining_date ?? ""}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Employee Full Name
              </label>
              <input
                name="full_name"
                required
                defaultValue={employee?.full_name ?? ""}
                placeholder="Rahim Uddin"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Department
                </label>
                <input
                  name="department"
                  required
                  defaultValue={employee?.department ?? ""}
                  placeholder="Operations"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Designation
                </label>
                <input
                  name="designation"
                  required
                  defaultValue={employee?.designation ?? ""}
                  placeholder="Executive"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>
            </div>

            {isEdit && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Employment Status
                </label>
                <select
                  name="status"
                  defaultValue={employee?.status ?? "active"}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f766e] disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : isEdit
                    ? "Save Changes"
                    : "Add Employee"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
