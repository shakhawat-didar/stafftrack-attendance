export const ANNUAL_CL_ALLOCATION = 10;
export const ANNUAL_SL_ALLOCATION = 14;
export const SHORT_LEAVE_HOURS_PER_CL = 8;

export interface LeaveYearBalance {
  employeeId: string;
  year: number;
  clAllocated: number;
  clUsed: number;
  slAllocated: number;
  slUsed: number;
  shortLeaveHours: number;
  shortLeaveClDeducted: number;
  pendingClDeduction: number;
}

export interface ShortLeaveConversionResult {
  nextBalance: LeaveYearBalance;
  clDeductedNow: number;
  remainingShortLeaveHours: number;
  clRemainingBalance: number;
  insufficientClWarning: boolean;
  wasDuplicate: boolean;
}

export function createInitialLeaveYear(
  employeeId: string,
  year: number
): LeaveYearBalance {
  return {
    employeeId,
    year,
    clAllocated: ANNUAL_CL_ALLOCATION,
    clUsed: 0,
    slAllocated: ANNUAL_SL_ALLOCATION,
    slUsed: 0,
    shortLeaveHours: 0,
    shortLeaveClDeducted: 0,
    pendingClDeduction: 0,
  };
}

export function getRemainingCl(balance: LeaveYearBalance): number {
  return Number((balance.clAllocated - balance.clUsed).toFixed(2));
}

export function getRemainingSl(balance: LeaveYearBalance): number {
  return Number((balance.slAllocated - balance.slUsed).toFixed(2));
}

/**
 * Pure, deterministic Short Leave conversion engine:
 * - Accumulates hours within the year.
 * - Every completed 8 hours deducts 1 CL.
 * - Preserves remaining hours (< 8) after conversion.
 * - Allows recording even when CL balance is 0 or negative, flagging
 *   insufficientClWarning and tracking pendingClDeduction.
 * - Enforces idempotency when an idempotencyKey has already been processed.
 */
export function applyShortLeave(
  balance: LeaveYearBalance,
  hours: number,
  options?: {
    idempotencyKey?: string;
    processedKeys?: Set<string>;
  }
): ShortLeaveConversionResult {
  if (hours <= 0 || hours > 8) {
    throw new Error("Short leave hours must be greater than 0 and at most 8.");
  }

  const key = options?.idempotencyKey?.trim();
  if (key && options?.processedKeys?.has(key)) {
    return {
      nextBalance: { ...balance },
      clDeductedNow: 0,
      remainingShortLeaveHours: balance.shortLeaveHours,
      clRemainingBalance: getRemainingCl(balance),
      insufficientClWarning:
        getRemainingCl(balance) < 0 || balance.pendingClDeduction > 0,
      wasDuplicate: true,
    };
  }

  if (key && options?.processedKeys) {
    options.processedKeys.add(key);
  }

  const totalHours = Number((balance.shortLeaveHours + hours).toFixed(2));
  const clDeductedNow = Math.floor(totalHours / SHORT_LEAVE_HOURS_PER_CL);
  const remainingShortLeaveHours = Number(
    (totalHours - clDeductedNow * SHORT_LEAVE_HOURS_PER_CL).toFixed(2)
  );

  const clBefore = getRemainingCl(balance);
  const shortfall =
    clDeductedNow > 0 && clBefore < clDeductedNow
      ? Number((clDeductedNow - Math.max(clBefore, 0)).toFixed(2))
      : 0;

  const nextBalance: LeaveYearBalance = {
    ...balance,
    clUsed: Number((balance.clUsed + clDeductedNow).toFixed(2)),
    shortLeaveHours: remainingShortLeaveHours,
    shortLeaveClDeducted: Number(
      (balance.shortLeaveClDeducted + clDeductedNow).toFixed(2)
    ),
    pendingClDeduction: Number(
      (balance.pendingClDeduction + shortfall).toFixed(2)
    ),
  };

  const clRemainingBalance = getRemainingCl(nextBalance);

  return {
    nextBalance,
    clDeductedNow,
    remainingShortLeaveHours,
    clRemainingBalance,
    insufficientClWarning:
      clRemainingBalance < 0 || nextBalance.pendingClDeduction > 0,
    wasDuplicate: false,
  };
}

/**
 * Idempotent annual reset for a collection of year-specific leave records.
 * Never mutates or deletes previous years' records.
 */
export function runIdempotentAnnualReset(
  existingRecords: LeaveYearBalance[],
  employeeIds: string[],
  targetYear: number
): {
  records: LeaveYearBalance[];
  initializedCount: number;
} {
  const existingKeys = new Set(
    existingRecords.map((r) => `${r.employeeId}:${r.year}`)
  );

  const nextRecords = [...existingRecords];
  let initializedCount = 0;

  for (const empId of employeeIds) {
    const key = `${empId}:${targetYear}`;
    if (!existingKeys.has(key)) {
      nextRecords.push(createInitialLeaveYear(empId, targetYear));
      existingKeys.add(key);
      initializedCount++;
    }
  }

  return {
    records: nextRecords,
    initializedCount,
  };
}
