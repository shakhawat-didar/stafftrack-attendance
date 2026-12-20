import test from "node:test";
import assert from "node:assert/strict";
import {
  filterEmployees,
  MAX_AVATAR_BYTES,
  validateAvatarFile,
  validateEmployeeInput,
} from "../src/lib/employees/validation.ts";
import type { Employee } from "../src/types/index.ts";

test("validateEmployeeInput accepts valid employee data and trims fields", () => {
  const res = validateEmployeeInput({
    control_number: " ST-101 ",
    full_name: " Rahim Uddin ",
    department: " Operations ",
    designation: " Officer ",
    joining_date: "2024-03-15",
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.data, {
    control_number: "ST-101",
    full_name: "Rahim Uddin",
    department: "Operations",
    designation: "Officer",
    joining_date: "2024-03-15",
    status: "active",
  });
});

test("validateEmployeeInput rejects invalid dates and empty control numbers", () => {
  assert.equal(
    validateEmployeeInput({
      control_number: "",
      full_name: "Rahim Uddin",
      department: "Ops",
      designation: "Officer",
      joining_date: "2024-03-15",
    }).ok,
    false
  );

  assert.equal(
    validateEmployeeInput({
      control_number: "ST-101",
      full_name: "Rahim Uddin",
      department: "Ops",
      designation: "Officer",
      joining_date: "15-03-2024",
    }).ok,
    false
  );
});

test("validateAvatarFile enforces WebP/JPEG/PNG and 1MB limit", () => {
  assert.equal(
    validateAvatarFile({ type: "image/webp", size: 50_000 }).ok,
    true
  );
  assert.equal(
    validateAvatarFile({ type: "image/svg+xml", size: 5_000 }).ok,
    false
  );
  assert.equal(
    validateAvatarFile({ type: "image/webp", size: MAX_AVATAR_BYTES + 1 }).ok,
    false
  );
});

test("filterEmployees filters by name, control number, department, and preserves inactive records", () => {
  const sample: Employee[] = [
    {
      id: "1",
      control_number: "ST-001",
      full_name: "Rahim Uddin",
      avatar_url: null,
      department: "Operations",
      designation: "Manager",
      joining_date: "2023-01-01",
      status: "active",
      created_by: null,
      created_at: "",
      updated_at: "",
    },
    {
      id: "2",
      control_number: "ST-002",
      full_name: "Karim Hasan",
      avatar_url: null,
      department: "Finance",
      designation: "Analyst",
      joining_date: "2023-05-10",
      status: "inactive",
      created_by: null,
      created_at: "",
      updated_at: "",
    },
  ];

  assert.equal(
    filterEmployees(sample, { query: "ST-002", status: "all" }).length,
    1
  );
  assert.equal(
    filterEmployees(sample, { query: "rahim", status: "active" }).length,
    1
  );
  assert.equal(
    filterEmployees(sample, { department: "Finance", status: "active" }).length,
    0
  );
  assert.equal(
    filterEmployees(sample, { department: "Finance", status: "inactive" }).length,
    1
  );
});
