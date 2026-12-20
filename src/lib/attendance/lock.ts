export interface AttendanceLockRecord {
  is_locked: boolean;
}

export type LockReason =
  | "explicit_lock"
  | "explicit_unlock"
  | "auto_locked"
  | "open";

export interface ResolvedMonthLock {
  isLocked: boolean;
  reason: LockReason;
}

/**
 * Determines whether a (year, month) attendance sheet is locked.
 * - Explicit row in `attendance_locks` always takes precedence (so Admin/Super Admin can unlock an auto-locked month).
 * - Otherwise, a month auto-locks 1 full day after the month ends (i.e. 2nd day of the next month onward).
 */
export function resolveMonthLockState(params: {
  year: number;
  month: number;
  lockRecord?: AttendanceLockRecord | null;
  now?: Date;
}): ResolvedMonthLock {
  if (params.lockRecord) {
    return params.lockRecord.is_locked
      ? { isLocked: true, reason: "explicit_lock" }
      : { isLocked: false, reason: "explicit_unlock" };
  }

  const now = params.now ?? new Date();
  const todayUtcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );

  // Last day of (year, month) in UTC
  const lastDay = new Date(Date.UTC(params.year, params.month, 0)).getUTCDate();
  const monthEndUtcMs = Date.UTC(params.year, params.month - 1, lastDay);

  const msPerDay = 24 * 60 * 60 * 1000;
  const daysAfterMonthEnd = Math.floor((todayUtcMs - monthEndUtcMs) / msPerDay);

  // 1-day grace period after month ends; auto-locks once > 1 day has passed
  if (daysAfterMonthEnd > 1) {
    return { isLocked: true, reason: "auto_locked" };
  }

  return { isLocked: false, reason: "open" };
}
