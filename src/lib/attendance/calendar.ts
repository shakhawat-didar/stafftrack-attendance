import type { AttendanceStatus } from "@/types";

export interface CalendarDay {
  dateStr: string; // YYYY-MM-DD
  dayNumber: number; // 1..31
  dayLabel: string; // "01".."31"
  dayOfWeek: number; // 0 (Sun) .. 6 (Sat)
  weekdayShort: string; // "Sun".."Sat"
}

export interface AttendanceStatusMeta {
  code: AttendanceStatus;
  label: string;
  badgeClass: string;
}

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "P",
  "A",
  "CL",
  "SL",
  "SH",
  "HD",
  "WO",
  "H",
];

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  AttendanceStatusMeta
> = {
  P: {
    code: "P",
    label: "Present",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  A: {
    code: "A",
    label: "Absent",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  CL: {
    code: "CL",
    label: "Casual Leave",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
  },
  SL: {
    code: "SL",
    label: "Sick Leave",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  SH: {
    code: "SH",
    label: "Short Leave",
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  HD: {
    code: "HD",
    label: "Half Day",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
  },
  WO: {
    code: "WO",
    label: "Weekly Off",
    badgeClass: "bg-slate-200 text-slate-700 border-slate-300",
  },
  H: {
    code: "H",
    label: "Holiday",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
  },
};

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function isValidAttendanceStatus(
  value: string
): value is AttendanceStatus {
  return (ATTENDANCE_STATUSES as string[]).includes(value);
}

export function getDaysInMonth(year: number, month: number): CalendarDay[] {
  const daysCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  const result: CalendarDay[] = [];

  for (let day = 1; day <= daysCount; day++) {
    const dd = String(day).padStart(2, "0");
    const dateStr = `${year}-${mm}-${dd}`;
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    result.push({
      dateStr,
      dayNumber: day,
      dayLabel: dd,
      dayOfWeek,
      weekdayShort: WEEKDAY_NAMES[dayOfWeek],
    });
  }

  return result;
}

export interface CellDisplay {
  displayStatus: AttendanceStatus | null;
  isExplicitRecord: boolean;
  isHoliday: boolean;
  holidayName?: string;
  isWeeklyOff: boolean;
}

export function resolveCellDisplay(params: {
  recordStatus?: AttendanceStatus;
  holidayName?: string;
  isWeeklyOff: boolean;
}): CellDisplay {
  const isHoliday = Boolean(params.holidayName);
  if (params.recordStatus) {
    return {
      displayStatus: params.recordStatus,
      isExplicitRecord: true,
      isHoliday,
      holidayName: params.holidayName,
      isWeeklyOff: params.isWeeklyOff,
    };
  }

  if (isHoliday) {
    return {
      displayStatus: "H",
      isExplicitRecord: false,
      isHoliday: true,
      holidayName: params.holidayName,
      isWeeklyOff: params.isWeeklyOff,
    };
  }

  if (params.isWeeklyOff) {
    return {
      displayStatus: "WO",
      isExplicitRecord: false,
      isHoliday: false,
      isWeeklyOff: true,
    };
  }

  return {
    displayStatus: null,
    isExplicitRecord: false,
    isHoliday: false,
    isWeeklyOff: false,
  };
}
