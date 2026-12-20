const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Formats a YYYY-MM-DD (or ISO timestamp) string as dd-Mmm-yyyy (e.g. "01-Jan-2027").
 */
export function formatDateDisplay(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return value;

  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  const monthName = SHORT_MONTHS[monthIdx];
  if (!monthName) return value;

  return `${day}-${monthName}-${year}`;
}

/**
 * Formats an ISO timestamp as "dd-Mmm-yyyy HH:MM:SS" in UTC.
 */
export function formatDateTimeDisplay(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;

  const day = String(d.getUTCDate()).padStart(2, "0");
  const monthName = SHORT_MONTHS[d.getUTCMonth()] ?? "";
  const year = d.getUTCFullYear();
  const time = d.toISOString().slice(11, 19);
  return `${day}-${monthName}-${year} ${time}`;
}
