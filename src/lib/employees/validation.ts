import type { Employee, EmploymentStatus } from "@/types";

export interface EmployeeFormInput {
  control_number: string;
  full_name: string;
  department: string;
  designation: string;
  joining_date: string;
  status?: EmploymentStatus;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export const MAX_AVATAR_BYTES = 1024 * 1024; // 1 MB
export const ALLOWED_AVATAR_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
]);

export function validateEmployeeInput(
  raw: EmployeeFormInput
): ValidationResult<Required<EmployeeFormInput>> {
  const control_number = raw.control_number.trim();
  const full_name = raw.full_name.trim();
  const department = raw.department.trim();
  const designation = raw.designation.trim();
  const joining_date = raw.joining_date.trim();
  const status: EmploymentStatus =
    raw.status === "inactive" ? "inactive" : "active";

  if (!control_number || control_number.length > 40) {
    return {
      ok: false,
      error: "Control Number is required and must be 40 characters or fewer.",
    };
  }

  if (!full_name || full_name.length < 2 || full_name.length > 120) {
    return {
      ok: false,
      error: "Employee Name must be between 2 and 120 characters.",
    };
  }

  if (!department || department.length > 80) {
    return {
      ok: false,
      error: "Department is required and must be 80 characters or fewer.",
    };
  }

  if (!designation || designation.length > 80) {
    return {
      ok: false,
      error: "Designation is required and must be 80 characters or fewer.",
    };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(joining_date)) {
    return {
      ok: false,
      error: "Joining Date must be a valid YYYY-MM-DD date.",
    };
  }

  const parsedDate = new Date(`${joining_date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime())) {
    return { ok: false, error: "Joining Date is invalid." };
  }

  return {
    ok: true,
    data: {
      control_number,
      full_name,
      department,
      designation,
      joining_date,
      status,
    },
  };
}

export function validateAvatarFile(file: {
  type: string;
  size: number;
}): ValidationResult<true> {
  if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      error: "Profile picture must be a WebP, JPEG, or PNG image.",
    };
  }

  if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
    return {
      ok: false,
      error: "Profile picture must be smaller than 1 MB.",
    };
  }

  return { ok: true, data: true };
}

export interface EmployeeFilterOptions {
  query?: string;
  department?: string;
  status?: "all" | EmploymentStatus;
}

export function filterEmployees(
  employees: Employee[],
  options: EmployeeFilterOptions
): Employee[] {
  const q = (options.query ?? "").trim().toLowerCase();
  const dept = (options.department ?? "").trim();
  const status = options.status ?? "all";

  return employees.filter((emp) => {
    if (status !== "all" && emp.status !== status) {
      return false;
    }
    if (dept && dept !== "all" && emp.department !== dept) {
      return false;
    }
    if (q) {
      const matchesName = emp.full_name.toLowerCase().includes(q);
      const matchesControl = emp.control_number.toLowerCase().includes(q);
      if (!matchesName && !matchesControl) {
        return false;
      }
    }
    return true;
  });
}
