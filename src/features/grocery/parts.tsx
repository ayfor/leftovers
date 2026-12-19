import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';

/** Square hairline checkbox with a 44pt hit area. Ink fill and a tick when checked. */
export function Checkbox({
  checked,
  onPress,
  label,
  disabled = false,
  testID,
}: {
  checked: boolean;
  onPress: () => void;
  /** Accessible name, for example the item name. */
  label: string;
  disabled?: boolean;
  testID?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      testID={testID}
      style={({ pressed }) => [
        { width: t.minTouch, height: t.minTouch, alignItems: 'center', justifyContent: 'center' },
        pressed && { opacity: 0.6 },
      ]}>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: t.radius,
          borderWidth: 1.5,
          borderColor: checked ? t.colors.ink : t.colors.muted,
          backgroundColor: checked ? t.colors.ink : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.5 : 1,
        }}>
        {checked ? (
          <AppText variant="small" style={{ color: t.colors.paper, fontWeight: '700', lineHeight: 18 }}>
            ✓
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const LEADER = ' .'.repeat(80);

/**
 * A menu line for a grocery item: name, dotted leader, quantity, with an optional muted note
 * beneath. `struck` dims and strikes through the text (checked items).
 */
export function ItemLine({
  name,
  value,
  note,
  struck = false,
}: {
  name: string;
  value: string;
  note?: string | null;
  struck?: boolean;
}) {
  const t = useTheme();
  const strike = struck ? ({ textDecorationLine: 'line-through', color: t.colors.muted } as const) : null;
  return (
    <View style={{ flex: 1, paddingVertical: t.spacing.sm, minHeight: t.minTouch, justifyContent: 'center' }}>
      <View style={styles.line}>
        <AppText variant="itemName" numberOfLines={1} style={[styles.name, strike]}>
          {name}
        </AppText>
        <View style={styles.leader} importantForAccessibility="no" accessibilityElementsHidden>
          <Text numberOfLines={1} ellipsizeMode="clip" style={[t.type.small, { color: t.colors.muted }]}>
            {LEADER}
          </Text>
        </View>
        <AppText variant="body" style={strike}>
          {value}
        </AppText>
      </View>
      {note ? (
        <AppText variant="small" tone="muted" numberOfLines={1}>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

/** Inline confirmation: a message and confirm/cancel buttons. Works on web, where Alert does not. */
export function ConfirmBar({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  danger = false,
  loading = false,
  children,
  testID = 'confirm-bar',
}: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  loading?: boolean;
  children?: ReactNode;
  testID?: string;
}) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="alert"
      testID={testID}
      style={{
        gap: t.spacing.md,
        padding: t.spacing.md,
        borderRadius: t.radius,
        borderWidth: t.hairline,
        borderColor: danger ? t.colors.expired : t.colors.rule,
        backgroundColor: t.colors.card,
      }}>
      <AppText variant="bodyStrong">{message}</AppText>
      {children}
      <View style={{ flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' }}>
        <Button label={confirmLabel} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} loading={loading} />
        <Button label="Cancel" variant="quiet" onPress={onCancel} disabled={loading} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'baseline' },
  name: { flexShrink: 1, maxWidth: '65%' },
  leader: { flex: 1, overflow: 'hidden', marginHorizontal: 6, minWidth: 16 },
});
