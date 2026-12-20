import { createClient } from "@/lib/supabase/server";
import type { Employee } from "@/types";

export async function listEmployees(): Promise<Employee[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .order("status", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("full_name", { ascending: true });

  if (error) {
    throw new Error(`Failed to load employees: ${error.message}`);
  }

  return (data ?? []) as Employee[];
}

export async function getEmployeeById(id: string): Promise<Employee | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return null;
  }

  return data as Employee;
}

export function extractDepartments(employees: Employee[]): string[] {
  const set = new Set<string>();
  for (const emp of employees) {
    if (emp.department) {
      set.add(emp.department);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
