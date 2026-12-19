import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useIngredients } from '@/data';

import { notificationsAdapter } from './adapter';
import { refreshPermission, useNotificationPrefs } from './prefs';
import { isOurs } from './reconcile';
import { queueCancelOurs, queueSync } from './sync';

/**
 * Keeps the device's expiry reminders in step with the pantry. Mount once, inside the signed-in
 * part of the root layout. Renders nothing; on web it does nothing at all.
 */
export function NotificationSync() {
  const router = useRouter();
  const hydrated = useNotificationPrefs((s) => s.hydrated);
  const enabled = useNotificationPrefs((s) => s.enabled);
  const permission = useNotificationPrefs((s) => s.permission?.status ?? null);
  const [foregrounds, setForegrounds] = useState(0);
  const supported = notificationsAdapter.supported;

  // Tapping one of our reminders opens the Pantry dashboard.
  useEffect(() => {
    if (!supported) return;
    return notificationsAdapter.onTap((id) => {
      if (isOurs(id)) router.navigate('/');
    });
  }, [supported, router]);

  // Unmounted (signed out, however that happened): the reminders describe the previous user's
  // pantry, so cancel them. Queued, so it lands after any sync still in flight.
  useEffect(() => {
    if (!supported) return;
    return () => void queueCancelOurs(notificationsAdapter);
  }, [supported]);

  // Read permission now and again on every return to the foreground (the user may have changed it in
  // system Settings); the bumped counter re-runs the sync with a fresh "now".
  useEffect(() => {
    if (!supported) return;
    void refreshPermission();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void refreshPermission();
      setForegrounds((n) => n + 1);
    });
    return () => sub.remove();
  }, [supported]);

  // Turned off: cancel ours. Needs no pantry data, so it does not query.
  useEffect(() => {
    if (!supported || !hydrated || enabled) return;
    void queueSync(notificationsAdapter, { items: [], enabled: false, now: new Date() });
  }, [supported, hydrated, enabled, foregrounds]);

  if (!supported || !hydrated || !enabled) return null;
  return <PantrySync permission={permission} foregrounds={foregrounds} />;
}

function PantrySync({ permission, foregrounds }: { permission: string | null; foregrounds: number }) {
  const { data } = useIngredients();

  useEffect(() => {
    if (!data) return;
    void queueSync(notificationsAdapter, { items: data, enabled: true, now: new Date() });
  }, [data, permission, foregrounds]);

  return null;
}
