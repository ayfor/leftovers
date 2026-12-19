const MS_PER_DAY = 86_400_000;

/** Parses `YYYY-MM-DD` (or the date part of an ISO timestamp) into its calendar parts. */
function parseDateParts(value: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);
  return [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
}

/** Local calendar date of `date` as `YYYY-MM-DD`. */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Adds whole calendar days to a `YYYY-MM-DD` date. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = parseDateParts(isoDate);
  return toISODate(new Date(y, m, d + days));
}

/**
 * Whole calendar days from `today` (local date) to `expiryDate` (`YYYY-MM-DD`).
 * 0 means it expires today, negative means it has expired. DST-safe.
 */
export function daysUntil(expiryDate: string, today: Date): number {
  const [y, m, d] = parseDateParts(expiryDate);
  const target = Date.UTC(y, m, d);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - now) / MS_PER_DAY);
}

/** Whole calendar days since an ISO timestamp, by local date. Never negative. */
export function daysSince(timestamp: string, today: Date): number {
  return Math.max(0, -daysUntil(toISODate(new Date(timestamp)), today));
}
