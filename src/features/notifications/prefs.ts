import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { notificationsAdapter } from './adapter';
import type { PermissionState } from './adapter.types';

export const PREFS_STORAGE_KEY = 'leftovers.notifications';

interface NotificationPrefsState {
  /** The user's choice, persisted on this device. Off until they turn it on in Settings. */
  enabled: boolean;
  /** True once the persisted choice has been read. */
  hydrated: boolean;
  /** Last known OS permission; null until first read. Not persisted (the OS is the source of truth). */
  permission: PermissionState | null;
  setEnabled: (enabled: boolean) => void;
  setPermission: (permission: PermissionState) => void;
}

export const useNotificationPrefs = create<NotificationPrefsState>()(
  persist(
    (set) => ({
      enabled: false,
      hydrated: false,
      permission: null,
      setEnabled: (enabled) => set({ enabled }),
      setPermission: (permission) => set({ permission }),
    }),
    {
      name: PREFS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ enabled: state.enabled }),
      onRehydrateStorage: () => () => useNotificationPrefs.setState({ hydrated: true }),
    },
  ),
);

/** Re-reads the OS permission into the store (on mount and on return to the foreground). */
export async function refreshPermission(adapter = notificationsAdapter): Promise<PermissionState | null> {
  if (!adapter.supported) return null;
  try {
    const permission = await adapter.getPermission();
    useNotificationPrefs.getState().setPermission(permission);
    return permission;
  } catch {
    return null;
  }
}
