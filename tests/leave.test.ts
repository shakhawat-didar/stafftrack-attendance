import test from "node:test";
import assert from "node:assert/strict";
import {
  applyShortLeave,
  createInitialLeaveYear,
  getRemainingCl,
  getRemainingSl,
  runIdempotentAnnualReset,
} from "../src/lib/leave/engine.ts";

test("Case 1: 2 hours Short Leave -> 0 CL deducted, 2h remaining", () => {
  const ly = createInitialLeaveYear("emp-1", 2026);
  const res = applyShortLeave(ly, 2);
  assert.equal(res.clDeductedNow, 0);
  assert.equal(res.remainingShortLeaveHours, 2);
  assert.equal(res.clRemainingBalance, 10);
});

test("Case 2: 6 hours Short Leave -> 0 CL deducted, 6h remaining", () => {
  const ly = createInitialLeaveYear("emp-1", 2026);
  const res = applyShortLeave(ly, 6);
  assert.equal(res.clDeductedNow, 0);
  assert.equal(res.remainingShortLeaveHours, 6);
  assert.equal(res.clRemainingBalance, 10);
});

test("Case 3: 8 hours Short Leave -> 1 CL deducted, 0h remaining", () => {
  const ly = createInitialLeaveYear("emp-1", 2026);
  const res = applyShortLeave(ly, 8);
  assert.equal(res.clDeductedNow, 1);
  assert.equal(res.remainingShortLeaveHours, 0);
  assert.equal(res.clRemainingBalance, 9);
});

test("Case 4: 10 hours Short Leave (6h + 4h) -> 1 CL deducted, 2h remaining", () => {
  const ly0 = createInitialLeaveYear("emp-1", 2026);
  const r1 = applyShortLeave(ly0, 6);
  const r2 = applyShortLeave(r1.nextBalance, 4);
  assert.equal(r2.clDeductedNow, 1);
  assert.equal(r2.remainingShortLeaveHours, 2);
  assert.equal(r2.clRemainingBalance, 9);
  assert.equal(r2.nextBalance.shortLeaveClDeducted, 1);
});

test("Case 5: 16 hours Short Leave (8h + 8h) -> 2 CL deducted, 0h remaining", () => {
  const ly0 = createInitialLeaveYear("emp-1", 2026);
  const r1 = applyShortLeave(ly0, 8);
  const r2 = applyShortLeave(r1.nextBalance, 8);
  assert.equal(r2.nextBalance.shortLeaveClDeducted, 2);
  assert.equal(r2.remainingShortLeaveHours, 0);
  assert.equal(r2.clRemainingBalance, 8);
});

test("Case 6: 18 hours Short Leave (8h + 8h + 2h) -> 2 CL deducted, 2h remaining", () => {
  const ly0 = createInitialLeaveYear("emp-1", 2026);
  const r1 = applyShortLeave(ly0, 8);
  const r2 = applyShortLeave(r1.nextBalance, 8);
  const r3 = applyShortLeave(r2.nextBalance, 2);
  assert.equal(r3.nextBalance.shortLeaveClDeducted, 2);
  assert.equal(r3.remainingShortLeaveHours, 2);
  assert.equal(r3.clRemainingBalance, 8);
});

test("Case 7: CL balance is zero -> records full Short Leave, tracks pending CL obligation & warns", () => {
  const ly = {
    ...createInitialLeaveYear("emp-1", 2026),
    clUsed: 10, // 0 CL remaining
  };
  const res = applyShortLeave(ly, 8);
  assert.equal(res.clDeductedNow, 1);
  assert.equal(res.clRemainingBalance, -1);
  assert.equal(res.nextBalance.pendingClDeduction, 1);
  assert.equal(res.insufficientClWarning, true);
});

test("Case 8: Multiple Short Leave entries (3h + 3h + 4h) accumulate accurately", () => {
  const ly0 = createInitialLeaveYear("emp-1", 2026);
  const r1 = applyShortLeave(ly0, 3);
  const r2 = applyShortLeave(r1.nextBalance, 3);
  const r3 = applyShortLeave(r2.nextBalance, 4);
  assert.equal(r3.nextBalance.shortLeaveClDeducted, 1);
  assert.equal(r3.remainingShortLeaveHours, 2);
  assert.equal(r3.clRemainingBalance, 9);
});

test("Case 9: Duplicate request prevention via idempotencyKey", () => {
  const processedKeys = new Set<string>();
  const ly0 = createInitialLeaveYear("emp-1", 2026);
  const r1 = applyShortLeave(ly0, 8, {
    idempotencyKey: "req-123",
    processedKeys,
  });
  const r2 = applyShortLeave(r1.nextBalance, 8, {
    idempotencyKey: "req-123",
    processedKeys,
  });
  assert.equal(r1.wasDuplicate, false);
  assert.equal(r2.wasDuplicate, true);
  assert.equal(r2.clDeductedNow, 0);
  assert.equal(r2.clRemainingBalance, 9);
});

test("Case 10: Concurrent Admin updates (serialized row-lock model) never lose or double-count hours", async () => {
  let state = createInitialLeaveYear("emp-1", 2026);
  const processedKeys = new Set<string>();
  let mutex = Promise.resolve();

  const submitSerialized = (hours: number, key: string) => {
    mutex = mutex.then(() => {
      const res = applyShortLeave(state, hours, {
        idempotencyKey: key,
        processedKeys,
      });
      state = res.nextBalance;
    });
    return mutex;
  };

  await Promise.all([
    submitSerialized(4, "adm-a-1"),
    submitSerialized(4, "adm-b-1"),
    submitSerialized(4, "adm-b-1"), // duplicate retry from Admin B
  ]);

  assert.equal(state.shortLeaveClDeducted, 1);
  assert.equal(state.shortLeaveHours, 0);
  assert.equal(getRemainingCl(state), 9);
});

test("Case 11, 12 & 13: January 1 reset is idempotent and preserves previous-year history", () => {
  const y2025 = {
    ...createInitialLeaveYear("emp-1", 2025),
    clUsed: 4,
    slUsed: 3,
    shortLeaveHours: 5, // unused 5h must expire on Jan 1
  };

  const reset1 = runIdempotentAnnualReset([y2025], ["emp-1", "emp-2"], 2026);
  assert.equal(reset1.initializedCount, 2);

  // Case 12: Repeated execution
  const reset2 = runIdempotentAnnualReset(
    reset1.records,
    ["emp-1", "emp-2"],
    2026
  );
  assert.equal(reset2.initializedCount, 0);
  assert.equal(reset2.records.length, 3); // 1 from 2025 + 2 from 2026

  // Case 11: Fresh 2026 balances
  const emp1_2026 = reset2.records.find(
    (r) => r.employeeId === "emp-1" && r.year === 2026
  )!;
  assert.equal(getRemainingCl(emp1_2026), 10);
  assert.equal(getRemainingSl(emp1_2026), 14);
  assert.equal(emp1_2026.shortLeaveHours, 0);

  // Case 13: Previous-year 2025 record preserved unchanged
  const emp1_2025 = reset2.records.find(
    (r) => r.employeeId === "emp-1" && r.year === 2025
  )!;
  assert.equal(emp1_2025.clUsed, 4);
  assert.equal(emp1_2025.slUsed, 3);
  assert.equal(emp1_2025.shortLeaveHours, 5);
});
