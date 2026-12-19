import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Switch, View } from 'react-native';

import { AppText, Button, ErrorState, Screen, SectionLabel, errorMessage } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAuth, useIngredients } from '@/data';
import { planNotifications } from '@/domain';
import { useTheme } from '@/hooks/use-theme';

import { notificationsAdapter } from './adapter';
import { refreshPermission, useNotificationPrefs } from './prefs';
import { describeNext } from './reconcile';
import { cancelOurs } from './sync';

export const BLOCKED_HELP =
  'Notifications are blocked for Leftovers. To turn them on, open Settings, then Notifications, then Leftovers, and allow notifications.';

export function SettingsScreen() {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<unknown>(null);

  const onSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      // Reminders describe this user's pantry; do not leave them behind for the next user.
      await cancelOurs(notificationsAdapter).catch(() => {});
      await signOut();
    } catch (error) {
      setSignOutError(error);
      setSigningOut(false);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <NotificationsSection />

      <View style={styles.section}>
        <SectionLabel>Account</SectionLabel>
        <AppText variant="small" tone="muted">
          Signed in as
        </AppText>
        <AppText variant="bodyStrong">{user?.email ?? 'Unknown account'}</AppText>
        <Button label="Sign out" variant="danger" loading={signingOut} onPress={() => void onSignOut()} />
        {signOutError ? (
          <AppText variant="small" tone="expired" accessibilityRole="alert">
            {errorMessage(signOutError) ?? 'Could not sign out'}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionLabel>About</SectionLabel>
        <AppText variant="small" tone="muted">{`Leftovers version ${Constants.expoConfig?.version ?? 'unknown'}`}</AppText>
      </View>
    </Screen>
  );
}

function NotificationsSection() {
  const t = useTheme();
  const supported = notificationsAdapter.supported;
  const enabled = useNotificationPrefs((s) => s.enabled);
  const hydrated = useNotificationPrefs((s) => s.hydrated);
  const permission = useNotificationPrefs((s) => s.permission);
  const setEnabled = useNotificationPrefs((s) => s.setEnabled);
  const setPermission = useNotificationPrefs((s) => s.setPermission);
  const [busy, setBusy] = useState(false);
  const [toggleError, setToggleError] = useState<unknown>(null);

  useEffect(() => {
    if (supported) void refreshPermission();
  }, [supported]);

  if (!supported) {
    return (
      <View style={styles.section}>
        <SectionLabel>Notifications</SectionLabel>
        <AppText tone="muted">Expiry reminders work on the phone app only. Open Leftovers on your iPhone to turn them on.</AppText>
      </View>
    );
  }

  const granted = permission?.status === 'granted';
  const blocked = permission?.status === 'denied' && !permission.canAskAgain;
  const on = enabled && granted;

  const onToggle = async (next: boolean) => {
    setToggleError(null);
    if (!next) {
      setEnabled(false);
      return;
    }
    setBusy(true);
    try {
      let current = await notificationsAdapter.getPermission();
      if (current.status !== 'granted' && current.canAskAgain) current = await notificationsAdapter.requestPermission();
      setPermission(current);
      setEnabled(current.status === 'granted');
    } catch (error) {
      setToggleError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.section}>
      <SectionLabel>Notifications</SectionLabel>
      <View style={[styles.row, { minHeight: t.minTouch, gap: t.spacing.md }]}>
        <View style={styles.rowText}>
          <AppText variant="bodyStrong">
            Expiry reminders
          </AppText>
          <AppText variant="small" tone="muted">
            09:00, two days before and on the day
          </AppText>
        </View>
        <Switch
          value={on}
          onValueChange={(next) => void onToggle(next)}
          disabled={busy || !hydrated}
          accessibilityLabel="Expiry reminders"
          trackColor={{ false: t.colors.rule, true: t.colors.accent }}
          thumbColor={t.colors.card}
          ios_backgroundColor={t.colors.rule}
        />
      </View>

      {blocked || (enabled && permission?.status === 'denied') ? (
        <View style={{ gap: t.spacing.sm }}>
          <AppText variant="small" tone="expired" accessibilityRole="alert">
            {BLOCKED_HELP}
          </AppText>
          <Button label="Open system settings" variant="quiet" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}

      {toggleError ? (
        <AppText variant="small" tone="expired" accessibilityRole="alert">
          {errorMessage(toggleError) ?? 'Could not change notifications'}
        </AppText>
      ) : null}

      {on ? <NextReminder /> : <AppText tone="muted">Nothing scheduled</AppText>}
    </View>
  );
}

function NextReminder() {
  const { data, isPending, error, refetch } = useIngredients();
  if (isPending) return <AppText tone="muted">Checking your pantry...</AppText>;
  if (error) return <ErrorState title="Could not check reminders" error={error} onRetry={() => void refetch()} />;
  const now = new Date();
  return <AppText>{describeNext(planNotifications(data, now), now)}</AppText>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowText: { flex: 1 },
});
