import { planNotifications, type PantryItem } from '@/domain';

import type { NotificationsAdapter } from './adapter.types';
import { fingerprintOf, isOurs, reconcile } from './reconcile';

export interface SyncInput {
  items: readonly Pick<PantryItem, 'id' | 'name' | 'status' | 'expiry_date'>[];
  /** The user's on/off choice. When off, every notification of ours is cancelled. */
  enabled: boolean;
  now: Date;
}

export interface SyncResult {
  cancelled: string[];
  scheduled: string[];
}

const NOTHING: SyncResult = { cancelled: [], scheduled: [] };

/**
 * Makes the device's scheduled notifications match the plan. Plans nothing (so cancels ours) when
 * notifications are off or permission is not granted; never touches notifications that are not ours.
 */
export async function syncSchedule(adapter: NotificationsAdapter, input: SyncInput): Promise<SyncResult> {
  if (!adapter.supported) return NOTHING;
  const permission = input.enabled ? await adapter.getPermission() : null;
  const plan = permission?.status === 'granted' ? planNotifications(input.items, input.now) : [];
  const { cancel, schedule } = reconcile(await adapter.getScheduled(), plan);
  for (const id of cancel) await adapter.cancel(id);
  for (const n of schedule) await adapter.schedule(n, fingerprintOf(n));
  return { cancelled: cancel, scheduled: schedule.map((n) => n.id) };
}

/** Cancels every notification of ours, for sign-out. */
export async function cancelOurs(adapter: NotificationsAdapter): Promise<void> {
  if (!adapter.supported) return;
  const scheduled = await adapter.getScheduled();
  for (const { id } of scheduled) if (isOurs(id)) await adapter.cancel(id);
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs `task` after whatever is already queued. Errors are logged in dev and turned into `fallback`. */
function enqueue<T>(task: () => Promise<T>, fallback: T, label: string): Promise<T> {
  const run = queue.then(task).catch((error: unknown) => {
    if (__DEV__) console.warn(label, error);
    return fallback;
  });
  queue = run;
  return run;
}

/**
 * Runs `syncSchedule` after any sync already in flight, so two quick pantry changes never interleave
 * their cancel and schedule calls. Errors are swallowed: the next change or foreground retries.
 */
export function queueSync(adapter: NotificationsAdapter, input: SyncInput): Promise<SyncResult> {
  return enqueue(() => syncSchedule(adapter, input), NOTHING, 'Notification sync failed');
}

/**
 * `cancelOurs` on the same queue, so a sync already in flight (with the previous user's pantry)
 * cannot schedule again after the cancel. Used on sign-out. Never rejects.
 */
export function queueCancelOurs(adapter: NotificationsAdapter): Promise<void> {
  return enqueue(() => cancelOurs(adapter), undefined, 'Cancelling notifications failed');
}
