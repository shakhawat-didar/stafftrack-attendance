"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ANNUAL_CL_ALLOCATION,
  ANNUAL_SL_ALLOCATION,
} from "@/lib/leave/engine";
import type {
  LeaveTransactionRow,
  LeaveYearRow,
  ShortLeaveRow,
} from "@/lib/leave/queries";
import {
  recordLeaveUsageAction,
  recordShortLeaveAction,
} from "@/app/(dashboard)/leave/actions";
import { EmployeeAvatar } from "@/components/staff/EmployeeAvatar";
import { formatDateDisplay } from "@/lib/date";
import type { Employee } from "@/types";

interface LeaveManagementClientProps {
  year: number;
  employees: Employee[];
  leaveYears: LeaveYearRow[];
  transactions: LeaveTransactionRow[];
  shortLeaves: ShortLeaveRow[];
  canManageLeaves: boolean;
}

export function LeaveManagementClient({
  year,
  employees,
  leaveYears,
  transactions,
  shortLeaves,
  canManageLeaves,
}: LeaveManagementClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [shortModalOpen, setShortModalOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [employees]);

  const leaveYearMap = useMemo(() => {
    const map = new Map<string, LeaveYearRow>();
    for (const ly of leaveYears) map.set(ly.employee_id, ly);
    return map;
  }, [leaveYears]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.full_name.toLowerCase().includes(q) ||
        e.control_number.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const yearOptions = [year - 1, year, year + 1];

  async function handleRecordLeave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await recordLeaveUsageAction(new FormData(e.currentTarget));
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Failed." });
      } else {
        setLeaveModalOpen(false);
        setFeedback({
          type: "success",
          text: res.message ?? "Leave recorded.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordShortLeave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await recordShortLeaveAction(new FormData(e.currentTarget));
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Failed." });
      } else {
        setShortModalOpen(false);
        setFeedback({
          type: res.warning ? "warning" : "success",
          text: res.warning
            ? `${res.message} ${res.warning}`
            : (res.message ?? "Short leave recorded."),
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
            Leave Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Annual CL ({ANNUAL_CL_ALLOCATION}d), SL ({ANNUAL_SL_ALLOCATION}d),
            and Short Leave (8h = 1 CL) accounting for {year}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Leave Year"
            value={year}
            onChange={(e) => router.push(`/leave?year=${e.target.value}`)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {canManageLeaves && (
            <>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(true)}
                className="rounded-lg bg-[#0f2942] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#1a3b5c]"
              >
                + Record CL / SL
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdempotencyKey(`sl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
                  setShortModalOpen(true);
                }}
                className="rounded-lg bg-[#0d9488] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0f766e]"
              >
                + Record Short Leave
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
              : feedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Employee Balances Table */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-[#0f2942]">
            Employee Leave Balances ({year})
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee or control no..."
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:w-64 focus:border-[#0d9488] focus:outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Employee</th>
                <th className="px-3 py-2.5 text-right">CL Alloc</th>
                <th className="px-3 py-2.5 text-right">CL Used</th>
                <th className="px-3 py-2.5 text-right">CL Bal</th>
                <th className="px-3 py-2.5 text-right">SL Alloc</th>
                <th className="px-3 py-2.5 text-right">SL Used</th>
                <th className="px-3 py-2.5 text-right">SL Bal</th>
                <th className="px-3 py-2.5 text-right">Short Leave (hrs)</th>
                <th className="px-3 py-2.5 text-right">SL→CL Conv.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.map((emp) => {
                const ly = leaveYearMap.get(emp.id);
                const clAlloc = ly?.cl_allocated ?? ANNUAL_CL_ALLOCATION;
                const clUsed = ly?.cl_used ?? 0;
                const clBal = Number((clAlloc - clUsed).toFixed(2));
                const slAlloc = ly?.sl_allocated ?? ANNUAL_SL_ALLOCATION;
                const slUsed = ly?.sl_used ?? 0;
                const slBal = Number((slAlloc - slUsed).toFixed(2));
                const shHours = ly?.short_leave_hours ?? 0;
                const shCl = ly?.short_leave_cl_deducted ?? 0;
                const hasInsufficientCl =
                  clBal < 0 || (ly?.pending_cl_deduction ?? 0) > 0;

                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <EmployeeAvatar
                          name={emp.full_name}
                          avatarUrl={emp.avatar_url}
                          size="sm"
                        />
                        <div>
                          <p className="font-medium text-slate-900">
                            {emp.full_name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {emp.control_number}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600">
                      {clAlloc}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700">
                      {clUsed}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold">
                      <span
                        className={
                          hasInsufficientCl
                            ? "rounded bg-rose-50 px-1.5 py-0.5 text-rose-700"
                            : "text-teal-700"
                        }
                      >
                        {clBal}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600">
                      {slAlloc}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700">
                      {slUsed}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                      {slBal}
                    </td>
                    <td className="px-3 py-2.5 text-right text-indigo-700">
                      {shHours}h
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700">
                      {shCl}d
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Short Leave & Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-[#0f2942]">
            Recent Short Leave Entries ({year})
          </h3>
          {shortLeaves.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No short leave entries recorded for {year}.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {shortLeaves.slice(0, 10).map((sl) => (
                <li key={sl.id} className="flex justify-between py-2">
                  <div>
                    <span className="font-medium text-slate-800">
                      {employeeMap.get(sl.employee_id)?.full_name ??
                        "Employee"}
                    </span>
                    <span className="ml-2 text-slate-500">
                      {formatDateDisplay(sl.leave_date)}
                    </span>
                  </div>
                  <span className="font-semibold text-indigo-700">
                    {sl.hours}h
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-[#0f2942]">
            Recent Leave Transactions ({year})
          </h3>
          {transactions.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No leave transactions recorded for {year}.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {transactions.slice(0, 10).map((tx) => (
                <li key={tx.id} className="flex justify-between py-2">
                  <div>
                    <span className="font-medium text-slate-800">
                      {employeeMap.get(tx.employee_id)?.full_name ??
                        "Employee"}
                    </span>
                    <span className="ml-2 text-slate-500">{tx.reason}</span>
                  </div>
                  <span className="font-semibold text-slate-700">
                    {tx.leave_type} ({tx.delta > 0 ? `+${tx.delta}` : tx.delta})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Record CL / SL Modal */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              Record Casual / Sick Leave
            </h2>
            <form onSubmit={handleRecordLeave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Employee
                </label>
                <select
                  name="employee_id"
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select employee...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.control_number})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Leave Type
                  </label>
                  <select
                    name="leave_type"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="CL">Casual Leave (CL)</option>
                    <option value="SL">Sick Leave (SL)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Days
                  </label>
                  <input
                    name="days"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="30"
                    defaultValue="1"
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Date
                </label>
                <input
                  name="reference_date"
                  type="date"
                  required
                  defaultValue={`${year}-01-01`}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reason
                </label>
                <input
                  name="reason"
                  placeholder="Optional note"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#0f2942] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {busy ? "Saving..." : "Save Leave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Short Leave Modal */}
      {shortModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-[#0f2942]">
              Record Short Leave (Hours)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Every 8 accumulated hours within {year} automatically deducts 1
              CL day.
            </p>
            <form onSubmit={handleRecordShortLeave} className="mt-4 space-y-4">
              <input
                type="hidden"
                name="idempotency_key"
                value={idempotencyKey}
              />
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Employee
                </label>
                <select
                  name="employee_id"
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select employee...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.control_number})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Date
                  </label>
                  <input
                    name="leave_date"
                    type="date"
                    required
                    defaultValue={`${year}-01-01`}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Hours (0.5 – 8)
                  </label>
                  <input
                    name="hours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="8"
                    defaultValue="2"
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reason
                </label>
                <input
                  name="reason"
                  placeholder="Optional note"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShortModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#0d9488] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {busy ? "Recording..." : "Record Short Leave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
