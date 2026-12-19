import type { NotificationsAdapter, PermissionState } from './adapter.types';

const unsupported: PermissionState = { status: 'denied', canAskAgain: false };

/** Web cannot schedule local notifications: every call is a clean no-op. */
export const notificationsAdapter: NotificationsAdapter = {
  supported: false,
  getPermission: async () => unsupported,
  requestPermission: async () => unsupported,
  getScheduled: async () => [],
  cancel: async () => {},
  schedule: async () => {},
  onTap: () => () => {},
};
