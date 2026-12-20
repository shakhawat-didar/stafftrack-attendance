import { createClient } from "@/lib/supabase/server";
import type { Employee } from "@/types";

export interface LeaveYearRow {
  id: string;
  employee_id: string;
  year: number;
  cl_allocated: number;
  cl_used: number;
  sl_allocated: number;
  sl_used: number;
  short_leave_hours: number;
  short_leave_cl_deducted: number;
  pending_cl_deduction: number;
}

export interface LeaveTransactionRow {
  id: string;
  employee_id: string;
  year: number;
  leave_type: "CL" | "SL";
  delta: number;
  reason: string;
  reference_date: string | null;
  source_type: string;
  created_at: string;
}

export interface ShortLeaveRow {
  id: string;
  employee_id: string;
  leave_date: string;
  year: number;
  hours: number;
  reason: string | null;
  created_at: string;
}

export interface LeaveBundle {
  employees: Employee[];
  leaveYears: LeaveYearRow[];
  transactions: LeaveTransactionRow[];
  shortLeaves: ShortLeaveRow[];
}

export async function getLeaveBundle(year: number): Promise<LeaveBundle> {
  const supabase = await createClient();

  const [empRes, lyRes, txRes, slRes] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .eq("status", "active")
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase.from("leave_years").select("*").eq("year", year),
    supabase
      .from("leave_transactions")
      .select("*")
      .eq("year", year)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("short_leave_records")
      .select("*")
      .eq("year", year)
      .order("leave_date", { ascending: false })
      .limit(50),
  ]);

  if (empRes.error) {
    throw new Error(`Failed to load employees: ${empRes.error.message}`);
  }

  return {
    employees: (empRes.data ?? []) as Employee[],
    leaveYears: (lyRes.data ?? []).map((row) => ({
      ...row,
      cl_allocated: Number(row.cl_allocated),
      cl_used: Number(row.cl_used),
      sl_allocated: Number(row.sl_allocated),
      sl_used: Number(row.sl_used),
      short_leave_hours: Number(row.short_leave_hours),
      short_leave_cl_deducted: Number(row.short_leave_cl_deducted),
      pending_cl_deduction: Number(row.pending_cl_deduction),
    })) as LeaveYearRow[],
    transactions: (txRes.data ?? []).map((tx) => ({
      ...tx,
      delta: Number(tx.delta),
    })) as LeaveTransactionRow[],
    shortLeaves: (slRes.data ?? []).map((sl) => ({
      ...sl,
      hours: Number(sl.hours),
    })) as ShortLeaveRow[],
  };
}
