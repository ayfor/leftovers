import { Pressable, StyleSheet, Text, View } from 'react-native';

import { urgencyColor } from '@/constants/theme';
import type { Urgency } from '@/domain';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface MenuRowProps {
  name: string;
  /** Right-hand value, for example "250 g". */
  value?: string;
  /** Urgency word shown after the value ("2 days", "expired"). Always pair colour with a word. */
  urgencyWord?: string | null;
  /** Colours the urgency word. */
  urgency?: Urgency;
  /** Muted line under the name (category, reasons, etc.). */
  detail?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

const LEADER = ' .'.repeat(80);

/** A menu line: name, dotted leader, right-hand value and optional coloured urgency word. */
export function MenuRow({ name, value, urgencyWord, urgency, detail, onPress, accessibilityLabel, testID }: MenuRowProps) {
  const t = useTheme();
  const label = accessibilityLabel ?? [name, value, urgencyWord].filter(Boolean).join(', ');
  const content = (
    <View style={{ paddingVertical: t.spacing.sm, minHeight: t.minTouch, justifyContent: 'center' }}>
      <View style={styles.line}>
        <AppText variant="itemName" numberOfLines={1} style={styles.name}>
          {name}
        </AppText>
        <View style={styles.leader} importantForAccessibility="no" accessibilityElementsHidden>
          <Text numberOfLines={1} ellipsizeMode="clip" style={[t.type.small, { color: t.colors.muted }]}>
            {LEADER}
          </Text>
        </View>
        {value ? <AppText variant="body">{value}</AppText> : null}
        {urgencyWord ? (
          <AppText
            variant="bodyStrong"
            style={{ color: urgencyColor(t.colors, urgency ?? 'none'), marginLeft: t.spacing.sm }}>
            {urgencyWord}
          </AppText>
        ) : null}
      </View>
      {detail ? (
        // Two lines fit every pantry reason at phone width ("Expires in 4 days · 25 g of 100 g left,
        // untouched 20 days"); one line cut them off.
        <AppText variant="small" tone="muted" numberOfLines={2}>
          {detail}
        </AppText>
      ) : null}
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'baseline' },
  name: { flexShrink: 1, maxWidth: '65%' },
  leader: { flex: 1, overflow: 'hidden', marginHorizontal: 6, minWidth: 16 },
});
