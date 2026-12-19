import { toISODate, type PlannedNotification } from '@/domain';

/** Every notification this app schedules has an id from `planNotifications`: `expiry-YYYY-MM-DD`. */
export const OUR_ID_PREFIX = 'expiry-';

/**
 * iOS keeps at most 64 pending local notifications per app and silently drops the rest. Plans are
 * sorted by date, so capping keeps the soonest ones and leaves headroom.
 */
export const MAX_SCHEDULED = 60;

/** A notification currently scheduled on the device, as the adapter reports it. */
export interface ScheduledEntry {
  id: string;
  /** What we stored when scheduling it; null for notifications we did not schedule. */
  fingerprint: string | null;
}

export interface ReconcilePlan {
  /** Our scheduled ids that are no longer planned, or whose content changed. */
  cancel: string[];
  /** Planned notifications missing from the device (or changed), in date order. */
  schedule: PlannedNotification[];
}

export function isOurs(id: string): boolean {
  return id.startsWith(OUR_ID_PREFIX);
}

/** Identifies the content of a planned notification, so a changed day gets rescheduled. */
export function fingerprintOf(n: PlannedNotification): string {
  return `${n.date.getTime()}|${n.title}|${n.body}`;
}

/**
 * Pure diff between what the device has scheduled and what the plan wants. Notifications that are
 * not ours are never cancelled. A changed notification appears in both lists (cancel, then
 * schedule again under the same id).
 */
export function reconcile(
  scheduled: readonly ScheduledEntry[],
  plan: readonly PlannedNotification[],
  limit: number = MAX_SCHEDULED,
): ReconcilePlan {
  const wanted = new Map(plan.slice(0, Math.max(0, limit)).map((n) => [n.id, n] as const));
  const current = new Map<string, string | null>();
  for (const entry of scheduled) if (isOurs(entry.id)) current.set(entry.id, entry.fingerprint);

  const cancel: string[] = [];
  for (const [id, fingerprint] of current) {
    const target = wanted.get(id);
    if (!target || fingerprintOf(target) !== fingerprint) cancel.push(id);
  }
  const schedule = [...wanted.values()].filter((n) => current.get(n.id) !== fingerprintOf(n));
  return { cancel, schedule };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function hhmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** When a notification fires, relative to `now`: "today 09:00", "Tuesday 09:00", "Tuesday 12 January 09:00". */
export function describeWhen(date: Date, now: Date): string {
  const day = toISODate(date);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - today.getTime()) / 86_400_000,
  );
  let label: string;
  if (day === toISODate(now)) label = 'today';
  else if (days === 1) label = 'tomorrow';
  else if (days > 1 && days < 7) label = WEEKDAYS[date.getDay()];
  else label = `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return `${label} ${hhmm(date)}`;
}

/** The Settings line: "Next: 3 items expire in 2 days, Tuesday 09:00" or "Nothing scheduled". */
export function describeNext(plan: readonly PlannedNotification[], now: Date): string {
  const next = plan[0];
  if (!next) return 'Nothing scheduled';
  return `Next: ${next.body.replace(/\.$/, '')}, ${describeWhen(next.date, now)}`;
}
