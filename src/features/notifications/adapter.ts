import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import type { NotificationsAdapter, PermissionState } from './adapter.types';

/** Android channel for expiry reminders. It must exist before the permission prompt on Android 13+. */
export const EXPIRY_CHANNEL_ID = 'expiry';

// Show our reminders as a banner even when the app is open.
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch {
  // Native module missing (unit tests without the native side): nothing to configure.
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(EXPIRY_CHANNEL_ID, {
    name: 'Expiry reminders',
    importance: AndroidImportance.DEFAULT,
  });
}

function toPermission(response: Notifications.NotificationPermissionsStatus): PermissionState {
  const provisional = response.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  const status = response.granted || provisional ? 'granted' : response.status === 'undetermined' ? 'undetermined' : 'denied';
  return { status, canAskAgain: response.canAskAgain };
}

function isTap(response: Notifications.NotificationResponse | null): response is Notifications.NotificationResponse {
  return !!response && response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER;
}

export const notificationsAdapter: NotificationsAdapter = {
  supported: true,

  getPermission: async () => toPermission(await Notifications.getPermissionsAsync()),

  requestPermission: async () => {
    await ensureChannel();
    return toPermission(
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    );
  },

  getScheduled: async () => {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    return requests.map((r) => {
      const fingerprint = r.content.data?.fingerprint;
      return { id: r.identifier, fingerprint: typeof fingerprint === 'string' ? fingerprint : null };
    });
  },

  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),

  schedule: async (n, fingerprint) => {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: { fingerprint, url: '/' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: n.date,
        channelId: EXPIRY_CHANNEL_ID,
      },
    });
  },

  onTap: (listener) => {
    try {
      // The tap that cold-started the app, if any. Cleared so a remount does not navigate again.
      const launch = Notifications.getLastNotificationResponse();
      if (isTap(launch)) {
        listener(launch.notification.request.identifier);
        Notifications.clearLastNotificationResponse();
      }
      const sub = Notifications.addNotificationResponseReceivedListener((response) => {
        if (!isTap(response)) return;
        listener(response.notification.request.identifier);
        Notifications.clearLastNotificationResponse();
      });
      return () => sub.remove();
    } catch {
      return () => {};
    }
  },
};
