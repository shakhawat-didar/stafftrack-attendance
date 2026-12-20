"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatRoleLabel } from "@/lib/permissions";
import {
  deleteUserAction,
  inviteUserAction,
  toggleUserActiveAction,
  updateUserRoleAction,
} from "@/app/(dashboard)/users/actions";
import type { UserProfile, UserRole } from "@/types";

export function UserManagementClient({
  users,
  currentUserId,
}: {
  users: UserProfile[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await inviteUserAction(new FormData(e.currentTarget));
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Invite failed." });
      } else {
        setInviteOpen(false);
        setFeedback({ type: "success", text: res.message ?? "Invited." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: UserRole) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateUserRoleAction(userId, nextRole);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Update failed." });
      } else {
        setFeedback({ type: "success", text: res.message ?? "Role updated." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(userId: string, nextActive: boolean) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await toggleUserActiveAction(userId, nextActive);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Update failed." });
      } else {
        setFeedback({ type: "success", text: res.message ?? "Status updated." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deleteUserAction(deleteTarget.id);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Delete failed." });
      } else {
        setDeleteTarget(null);
        setFeedback({ type: "success", text: res.message ?? "User deleted." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            User Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Add Admins or Viewers with an initial password and manage system
            access (Super Admin only).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowPassword(false);
            setInviteOpen(true);
          }}
          className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f766e]"
        >
          + Add User
        </button>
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

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isProtected =
                  u.role === "super_admin" || u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {u.full_name || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[#0f2942]">
                        {formatRoleLabel(u.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          u.is_active
                            ? "bg-teal-50 text-teal-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {u.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isProtected ? (
                        <span className="text-xs text-slate-400">Protected</span>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleRoleChange(
                                u.id,
                                u.role === "admin" ? "viewer" : "admin"
                              )
                            }
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Make {u.role === "admin" ? "Viewer" : "Admin"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleToggleActive(u.id, !u.is_active)
                            }
                            className="rounded-md border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50"
                          >
                            {u.is_active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(u)}
                            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              Add User
            </h2>
            <form onSubmit={handleInvite} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  name="full_name"
                  required
                  placeholder="Hasan Mahmud"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="user@company.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-14 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-2 flex items-center px-2 text-xs font-medium text-slate-500 hover:text-[#0f2942]"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Role
                </label>
                <select
                  name="role"
                  defaultValue="viewer"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="viewer">Viewer (Read-Only)</option>
                  <option value="admin">Admin (Management)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {busy ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              Delete User
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to permanently delete{" "}
              <span className="font-medium text-slate-900">
                {deleteTarget.full_name || deleteTarget.email}
              </span>{" "}
              ({deleteTarget.email})? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteUser}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? "Deleting..." : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
