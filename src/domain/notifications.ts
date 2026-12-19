import { addDays } from './dates';
import type { PantryItem } from './types';

export const NOTIFY_HOUR = 9;
export const NOTIFY_DAYS_BEFORE = 2;

export interface PlannedNotification {
  /** Stable per day: `expiry-YYYY-MM-DD`. Use it as the scheduled notification identifier. */
  id: string;
  /** Local 09:00 on the notification day. Always after `today`. */
  date: Date;
  title: string;
  body: string;
  /** Items expiring on that day. */
  expiringToday: string[];
  /** Items expiring two days after that day. */
  expiringSoon: string[];
}

function at9(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d, NOTIFY_HOUR, 0, 0, 0);
}

function phrase(names: string[], when: string): string {
  if (names.length === 1) return `${names[0]} expires ${when}`;
  return `${names.length} items expire ${when}`;
}

/**
 * For each active item with an expiry date: one reminder at 09:00 local two days before and one
 * at 09:00 on the day. Drops anything at or before `today` (a full timestamp). At most one
 * notification per day; items sharing a day are grouped ("3 items expire in 2 days").
 * Sorted by date.
 */
export function planNotifications(
  ingredients: readonly Pick<PantryItem, 'id' | 'name' | 'status' | 'expiry_date'>[],
  today: Date,
): PlannedNotification[] {
  const byDay = new Map<string, { today: string[]; soon: string[] }>();
  const add = (day: string, bucket: 'today' | 'soon', name: string) => {
    if (at9(day).getTime() <= today.getTime()) return;
    const entry = byDay.get(day) ?? { today: [], soon: [] };
    entry[bucket].push(name);
    byDay.set(day, entry);
  };

  for (const item of ingredients) {
    if (item.status !== 'active' || !item.expiry_date) continue;
    const expiry = item.expiry_date.slice(0, 10);
    add(addDays(expiry, -NOTIFY_DAYS_BEFORE), 'soon', item.name);
    add(expiry, 'today', item.name);
  }

  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, entry]) => {
      const parts: string[] = [];
      if (entry.today.length) parts.push(phrase(entry.today, 'today'));
      if (entry.soon.length) parts.push(phrase(entry.soon, `in ${NOTIFY_DAYS_BEFORE} days`));
      return {
        id: `expiry-${day}`,
        date: at9(day),
        title: entry.today.length ? 'Use it today' : 'Use it soon',
        body: `${parts.join('; ')}.`,
        expiringToday: entry.today,
        expiringSoon: entry.soon,
      };
    });
}
