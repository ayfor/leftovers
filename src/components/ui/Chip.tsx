import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface ChipProps {
  label: string;
  selected?: boolean;
  /** Without onPress the chip is a static tag. */
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/** Small hairline-bordered tag; selected chips are ink-filled. Pressable chips keep a 44pt hit area. */
export function Chip({ label, selected = false, onPress, accessibilityLabel, testID }: ChipProps) {
  const t = useTheme();
  const body = (
    <View
      style={{
        paddingHorizontal: t.spacing.md,
        paddingVertical: t.spacing.xs + 2,
        borderRadius: t.radius,
        borderWidth: t.hairline,
        borderColor: selected ? t.colors.ink : t.colors.rule,
        backgroundColor: selected ? t.colors.ink : 'transparent',
      }}>
      <AppText variant="small" style={{ color: selected ? t.colors.paper : t.colors.ink }}>
        {label}
      </AppText>
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      hitSlop={8}
      testID={testID}
      style={({ pressed }) => [{ minHeight: t.minTouch, justifyContent: 'center' }, pressed && { opacity: 0.7 }]}>
      {body}
    </Pressable>
  );
}
