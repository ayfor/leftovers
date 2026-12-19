import type { PlannedNotification } from '@/domain';

import type { ScheduledEntry } from './reconcile';

export interface PermissionState {
  status: 'granted' | 'denied' | 'undetermined';
  /** False once the user has denied on iOS: only system Settings can turn it back on. */
  canAskAgain: boolean;
}

/**
 * The only seam between this feature and `expo-notifications`. Native lives in `adapter.ts`,
 * web in `adapter.web.ts` (a no-op), and tests pass a fake.
 */
export interface NotificationsAdapter {
  /** False on web: scheduling local notifications is not available there. */
  supported: boolean;
  getPermission(): Promise<PermissionState>;
  requestPermission(): Promise<PermissionState>;
  getScheduled(): Promise<ScheduledEntry[]>;
  cancel(id: string): Promise<void>;
  schedule(notification: PlannedNotification, fingerprint: string): Promise<void>;
  /** Calls `listener` with the notification id when the user taps one (including the tap that launched the app). */
  onTap(listener: (id: string) => void): () => void;
}
