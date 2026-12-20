"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  reorderEmployeesAction,
  toggleEmployeeStatusAction,
} from "@/app/(dashboard)/staff/actions";
import { filterEmployees } from "@/lib/employees/validation";
import { formatDateDisplay } from "@/lib/date";
import type { Employee, EmploymentStatus } from "@/types";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { EmployeeFormModal } from "./EmployeeFormModal";

interface StaffDirectoryClientProps {
  initialEmployees: Employee[];
  departments: string[];
  canManageEmployees: boolean;
  canUploadAvatars: boolean;
}

export function StaffDirectoryClient({
  initialEmployees,
  departments,
  canManageEmployees,
  canUploadAvatars,
}: StaffDirectoryClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState<"all" | EmploymentStatus>("active");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [prevInitial, setPrevInitial] = useState<Employee[]>(initialEmployees);
  const [orderedEmployees, setOrderedEmployees] =
    useState<Employee[]>(initialEmployees);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  if (prevInitial !== initialEmployees) {
    setPrevInitial(initialEmployees);
    setOrderedEmployees(initialEmployees);
  }

  const canReorder =
    canManageEmployees && query.trim() === "" && department === "all";

  const filtered = useMemo(
    () =>
      filterEmployees(orderedEmployees, {
        query,
        department,
        status,
      }),
    [orderedEmployees, query, department, status]
  );

  async function handleDropOnRow(targetId: string) {
    if (!canReorder || !draggedId || draggedId === targetId || savingOrder) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const fromIndex = orderedEmployees.findIndex((e) => e.id === draggedId);
    const toIndex = orderedEmployees.findIndex((e) => e.id === targetId);
    if (fromIndex === -1 || toIndex === -1) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const next = [...orderedEmployees];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    const previous = orderedEmployees;
    setOrderedEmployees(next);
    setDraggedId(null);
    setDragOverId(null);
    setSavingOrder(true);
    setFeedback(null);

    try {
      const res = await reorderEmployeesAction(next.map((e) => e.id));
      if (!res.ok) {
        setOrderedEmployees(previous);
        setFeedback({
          type: "error",
          text: res.error ?? "Failed to save employee order.",
        });
      } else {
        setFeedback({
          type: "success",
          text: "Staff serial order updated.",
        });
        router.refresh();
      }
    } finally {
      setSavingOrder(false);
    }
  }

  async function handleToggleStatus(emp: Employee) {
    const nextStatus: EmploymentStatus =
      emp.status === "active" ? "inactive" : "active";
    setBusyId(emp.id);
    setFeedback(null);

    try {
      const res = await toggleEmployeeStatusAction(emp.id, nextStatus);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "Failed to update employee status.",
        });
      } else {
        setFeedback({
          type: "success",
          text:
            nextStatus === "inactive"
              ? `${emp.full_name} deactivated. Historical records remain preserved.`
              : `${emp.full_name} reactivated.`,
        });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            Staff Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage employee profiles, control numbers, departments, and status.
          </p>
        </div>

        {canManageEmployees && (
          <button
            type="button"
            onClick={() => {
              setEditingEmployee(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center rounded-lg bg-[#0d9488] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0f766e]"
          >
            + Add Employee
          </button>
        )}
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

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by Name or Control No..."
          className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
        />

        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
        >
          <option value="all">All Departments</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as "all" | EmploymentStatus)
          }
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
        >
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
          <option value="all">All Statuses</option>
        </select>
      </div>

      {/* Directory Table */}
      {canManageEmployees && filtered.length > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {canReorder
              ? "Tip: Drag and drop any row to change the staff serial order."
              : "Clear search and department filters to drag and reorder staff."}
          </span>
          {savingOrder && (
            <span className="font-medium text-[#0d9488]">Saving order...</span>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No employees match your filters.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your search query or add a new employee.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="w-16 px-4 py-3">#</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Control No.</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Joining Date</th>
                  <th className="px-4 py-3">Status</th>
                  {canManageEmployees && (
                    <th className="px-4 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((emp, index) => (
                  <tr
                    key={emp.id}
                    draggable={canReorder && !savingOrder}
                    onDragStart={(e) => {
                      if (!canReorder || savingOrder) return;
                      setDraggedId(emp.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", emp.id);
                    }}
                    onDragOver={(e) => {
                      if (!canReorder || !draggedId || draggedId === emp.id)
                        return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverId !== emp.id) {
                        setDragOverId(emp.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverId === emp.id) {
                        setDragOverId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      void handleDropOnRow(emp.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`transition-colors hover:bg-slate-50/70 ${
                      draggedId === emp.id ? "opacity-40" : ""
                    } ${
                      dragOverId === emp.id
                        ? "border-t-2 border-[#0d9488] bg-teal-50/40"
                        : ""
                    } ${canReorder ? "cursor-grab active:cursor-grabbing" : ""}`}
                  >
                    <td className="px-4 py-3 text-xs font-medium text-slate-500">
                      <div className="flex items-center gap-2">
                        {canReorder && (
                          <span
                            title="Drag to reorder"
                            aria-hidden="true"
                            className="select-none text-sm leading-none text-slate-400"
                          >
                            ⋮⋮
                          </span>
                        )}
                        <span>{index + 1}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <EmployeeAvatar
                          name={emp.full_name}
                          avatarUrl={emp.avatar_url}
                          size="md"
                        />
                        <span className="font-medium text-slate-900">
                          {emp.full_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {emp.control_number}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {emp.department}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {emp.designation}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateDisplay(emp.joining_date)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          emp.status === "active"
                            ? "bg-teal-50 text-teal-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {emp.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {canManageEmployees && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmployee(emp);
                              setModalOpen(true);
                            }}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === emp.id}
                            onClick={() => handleToggleStatus(emp)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                              emp.status === "active"
                                ? "border border-amber-200 text-amber-800 hover:bg-amber-50"
                                : "border border-teal-200 text-teal-800 hover:bg-teal-50"
                            } disabled:opacity-60`}
                          >
                            {emp.status === "active"
                              ? "Deactivate"
                              : "Reactivate"}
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

      {modalOpen && (
        <EmployeeFormModal
          employee={editingEmployee}
          canUploadAvatar={canUploadAvatars}
          onClose={() => {
            setModalOpen(false);
            router.refresh();
          }}
          onSaved={(msg) => {
            setModalOpen(false);
            setFeedback({ type: "success", text: msg });
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
